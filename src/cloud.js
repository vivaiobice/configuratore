import { projectPayloadToArchiveItem, projectPayloadToState, toProjectRow, toSessionRow, toVisitorRow } from './backend.js?v=1.3.19';
import { mergeLocalProjects } from './local-projects.js?v=1.3.19';
import { buildResumeUrl, newResumeToken, sha256Hex } from './resume.js';

function projectHasGeometry(project) {
  return (Array.isArray(project?.geometry) && project.geometry.length >= 3)
    || (Array.isArray(project?.fields) && project.fields.some((field) => Array.isArray(field?.geometry) && field.geometry.length >= 3));
}

export async function hydrateOwnedProjects({ backend, ownerUserId, storage, currentProject, environment = 'TEST' }) {
  if (!backend || !ownerUserId) return { projects:[], imported:0, activeProject:null };
  const payloads = await backend.listOwnedProjects(ownerUserId, environment);
  const importedItems = payloads.map(projectPayloadToArchiveItem);
  const projects = mergeLocalProjects(storage, importedItems);
  return {
    projects,
    imported:importedItems.length,
    activeProject:projectHasGeometry(currentProject) ? null : (importedItems[0] ?? null)
  };
}

export function createCloudService({
  backend,
  sessionId,
  environment = 'TEST',
  consentState = 'necessary',
  referrer = '',
  deviceClass = null,
  resumeBaseUrl = null,
  initialResumeToken = null,
  initialCloud = null,
  resumeRequest = null
}) {
  if (!backend) throw new TypeError('backend required');
  let activeConsentState = consentState;
  let ownerUserId = null;
  let ownerKind = null;
  let projectId = initialCloud?.projectId ?? null;
  let publicCode = initialCloud?.publicCode ?? null;
  let contactId = initialCloud?.contactId ?? null;
  let visitorId = null;
  let resumeToken = initialResumeToken ?? initialCloud?.resumeToken ?? null;
  let resumeUrl = null;
  let restoredState = null;
  let initialized = false;
  let initialization = null;
  let consentQueue = Promise.resolve();

  function currentResumeUrl() {
    return resumeBaseUrl && publicCode && resumeToken ? buildResumeUrl(resumeBaseUrl, publicCode, resumeToken) : null;
  }

  function snapshot(extra = {}) {
    return { ownerUserId, ownerKind, projectId, publicCode, contactId, visitorId, resumeToken, resumeUrl, restoredState, ...extra };
  }

  function initialize() {
    if(initialized)return Promise.resolve(snapshot());
    if(!initialization)initialization=initializeOnce().finally(()=>{initialization=null;});
    return initialization;
  }

  async function initializeOnce() {
    const session = await backend.ensureAnonymousSession();
    ownerUserId = session?.user?.id ?? null;
    if (!ownerUserId) throw new Error('Anonymous owner unavailable');
    ownerKind = session.user.is_anonymous === true
      ? 'guest'
      : (session.user.app_metadata?.role === 'admin' ? 'admin' : 'user');
    if (typeof backend.upsertProfile === 'function') {
      await backend.upsertProfile({
        user_id:ownerUserId,
        owner_kind:ownerKind,
        last_seen_at:new Date().toISOString()
      });
    }
    if (activeConsentState === 'analytics') {
      const visitor = await backend.upsertVisitor(toVisitorRow({ ownerUserId, analyticsConsent:true }));
      visitorId = activeConsentState === 'analytics' ? visitor.id : null;
    }
    await backend.upsertSession(toSessionRow({
      sessionId,
      ownerUserId,
      environment,
      analyticsConsent: activeConsentState === 'analytics',
      visitorId,
      referrer,
      deviceClass
    }));

    if (resumeRequest?.publicCode && resumeRequest?.token) {
      const payload = await backend.claimProject(resumeRequest.publicCode, resumeRequest.token);
      projectId = payload.id;
      publicCode = payload.public_code ?? resumeRequest.publicCode;
      contactId = payload.contact_id ?? null;
      resumeToken = resumeRequest.token;
      resumeUrl = currentResumeUrl();
      const contact = contactId ? await backend.loadContact(contactId) : null;
      restoredState = projectPayloadToState(payload, contact, { resumeToken, resumeUrl });
    }

    initialized = true;
    return snapshot();
  }

  // Allowlisted counts and categories only: no project names, search terms,
  // coordinates, exact planting parameters or arbitrary caller-supplied keys.
  const eventSchemas={
    configurator_opened:{device:['mobile','desktop']},
    manual_area_calculated:{},
    perimeter_completed:{},
    excluded_zone_added:{type:['area','line','passage']},
    gps_used:{source:['button','desktop','mobile']},
    location_searched:{found:'boolean'},
    cadastre_toggled:{visible:'boolean'},
    base_map_changed:{base:['satellite','street']},
    planting_spacing_changed:{},
    advanced_option_changed:{option:['headland','post_spacing','mechanized_harvest','project_context'],enabled:'boolean'},
    orientation_changed:{},
    plant_material_changed:{field:['grape_variety','clone_selection','rootstock'],defined:'boolean'},
    session_engagement:{activeSeconds:'seconds'},
    navigation_speed:{bucket:['under_1s','1_to_3s','3_to_6s','over_6s']}
  };
  function sanitizeEventPayload(eventType,payload={}){
    const schema=Object.hasOwn(eventSchemas,eventType)?eventSchemas[eventType]:null;
    if(!schema)return null;
    const clean={};
    for(const [key,rule] of Object.entries(schema)){
      const value=payload?.[key];
      if(rule==='boolean'&&typeof value==='boolean')clean[key]=value;
      else if(rule==='seconds'&&Number.isInteger(value)&&value>=1&&value<=120)clean[key]=value;
      else if(Array.isArray(rule)&&rule.includes(value))clean[key]=value;
    }
    if(eventType==='session_engagement'&&!clean.activeSeconds)return null;
    if(eventType==='navigation_speed'&&!clean.bucket)return null;
    return clean;
  }

  function updateConsent(nextState) {
    if(nextState !== 'necessary' && nextState !== 'analytics')throw new TypeError('Invalid consent state');
    activeConsentState=nextState;
    if(nextState==='necessary')visitorId=null;
    const update=async()=>{
      await initialize();
      if(activeConsentState!==nextState)return snapshot();
      if(nextState==='analytics'){
        const visitor=await backend.upsertVisitor(toVisitorRow({ownerUserId,analyticsConsent:true}));
        if(activeConsentState!==nextState)return snapshot();
        visitorId=visitor.id;
      }
      await backend.upsertSession(toSessionRow({sessionId,ownerUserId,environment,analyticsConsent:activeConsentState==='analytics',visitorId,referrer,deviceClass}));
      return snapshot();
    };
    consentQueue=consentQueue.catch(()=>{}).then(update);
    return consentQueue;
  }

  async function trackEvent(eventType,payload={}){
    if(activeConsentState!=='analytics')return false;
    const sanitized=sanitizeEventPayload(eventType,payload);
    if(sanitized===null)return false;
    await initialize();
    if(activeConsentState!=='analytics'||!visitorId)return false;
    await backend.recordEvent({owner_user_id:ownerUserId,project_id:null,session_id:sessionId,visitor_id:visitorId,environment,event_type:eventType,event_payload:sanitized});
    return true;
  }

  async function saveProject(state, metrics, { status = null } = {}) {
    await initialize();
    if (!resumeToken) resumeToken = newResumeToken();
    const resumeTokenHash = await sha256Hex(resumeToken);
    const row = toProjectRow(state, metrics, { ownerUserId, sessionId, projectId, contactId, resumeTokenHash });
    if (status) row.status = status;
    const saved = await backend.upsertProject(row);
    projectId = saved.id;
    publicCode = saved.public_code ?? publicCode;
    resumeUrl = currentResumeUrl();
    if (status === 'saved') {
      await backend.recordEvent({
        owner_user_id: ownerUserId,
        project_id: projectId,
        session_id: sessionId,
        visitor_id: activeConsentState === 'analytics' ? visitorId : null,
        environment,
        event_type: 'project_saved',
        event_payload: {}
      });
    }
    return snapshot({ status: saved.status ?? row.status });
  }

  async function saveContactAndProject(state, metrics, contact) {
    await initialize();
    const savedContact = await backend.saveContact(contact, { ownerUserId });
    contactId = savedContact.id;
    await saveProject({ ...state, contact }, metrics, { status: 'saved' });
    await backend.recordEvent({
      owner_user_id: ownerUserId,
      project_id: projectId,
      session_id: sessionId,
      visitor_id: visitorId,
      environment,
      event_type: 'contact_completed',
      event_payload: {}
    });
    return snapshot({ status: 'saved' });
  }

  async function requestQuote(state, metrics, {fieldIds,contact,requestKey} = {}) {
    await initialize();
    if (!projectId) await saveProject(state, metrics, { status: 'saved' });
    const quote = await backend.requestQuote({ projectId, fieldIds, contact, requestKey, privacyAccepted:true });
    if(!quote.delivered)throw new Error('Invio preventivo non confermato');
    contactId=quote.contactId??contactId;
    await backend.recordEvent({
      owner_user_id: ownerUserId,
      project_id: projectId,
      session_id: sessionId,
      visitor_id: visitorId,
      environment,
      event_type: 'quote_requested',
      event_payload: { quote_request_id: quote.id }
    });
    return snapshot({ quoteRequestId: quote.id, status: 'quote_requested' });
  }

  function selectProject(cloud = {}) {
    projectId = cloud.projectId ?? null;
    publicCode = cloud.publicCode ?? null;
    contactId = cloud.contactId ?? null;
    resumeToken = cloud.resumeToken ?? null;
    resumeUrl = cloud.resumeUrl ?? currentResumeUrl();
    restoredState = null;
    return snapshot();
  }

  return { initialize, updateConsent, trackEvent, saveProject, saveContactAndProject, requestQuote, selectProject, snapshot };
}
