/* =========================================================
   Vitalis — Patient Records
   Frontend application logic

   This file is the FRONTEND ONLY. It talks to a backend over
   a small REST contract (see API section below). If no backend
   is reachable, it falls back to an in-browser DEMO MODE so the
   UI is fully explorable on its own — including a simulated
   AI remark generation step — and the fallback paths are the
   exact spots a real backend integration plugs into.
   ========================================================= */

(() => {
  'use strict';

  /* ===================================================
     1. CONFIG — point this at your Python backend
     =================================================== */
  const API_BASE = window.VITALIS_API_BASE || '/api/patients';
  // Expected backend contract:
  //   GET    /api/patients              -> [ {id, fullName, dob, email, glucose, haemoglobin, cholesterol, remarks, createdAt}, ... ]
  //   POST   /api/patients              -> body: {fullName, dob, email, glucose, haemoglobin, cholesterol}
  //                                         returns created record WITH "remarks" populated by the backend's
  //                                         call to the external AI/ML Health API.
  //   PUT    /api/patients/:id          -> body: same as POST, returns updated record (remarks re-generated
  //                                         if vitals changed).
  //   DELETE /api/patients/:id          -> 204 No Content

  let USE_DEMO_MODE = false; // flipped on automatically if the API is unreachable

  /* ===================================================
     2. STATE
     =================================================== */
  let patients = [];
  let searchTerm = '';
  let editingId = null;
  let pendingDeleteId = null;

  /* ===================================================
     3. DOM REFS
     =================================================== */
  const $ = (id) => document.getElementById(id);

  const ledgerBody      = $('ledgerBody');
  const statTotal       = $('statTotal');
  const statFlagged     = $('statFlagged');
  const statAvgGlucose  = $('statAvgGlucose');
  const emptyState      = $('emptyState');
  const noResultsState  = $('noResultsState');
  const searchInput     = $('searchInput');

  const scrim           = $('scrim');
  const panel           = $('panel');
  const panelTitle      = $('panelTitle');
  const patientForm     = $('patientForm');
  const patientIdInput  = $('patientId');

  const fullNameInput   = $('fullName');
  const dobInput        = $('dob');
  const emailInput      = $('email');
  const glucoseInput    = $('glucose');
  const haemoglobinInput= $('haemoglobin');
  const cholesterolInput= $('cholesterol');

  const remarksEmpty    = $('remarksEmpty');
  const remarksContent  = $('remarksContent');
  const remarksRail     = $('remarksRail');
  const remarksText     = $('remarksText');
  const remarksLoading  = $('remarksLoading');

  const saveBtn         = $('saveBtn');
  const saveBtnLabel    = saveBtn.querySelector('.btn__label');
  const saveBtnSpinner  = saveBtn.querySelector('.btn__spinner');

  const deleteScrim     = $('deleteScrim');
  const deleteDialog    = $('deleteDialog');
  const deleteDialogText= $('deleteDialogText');

  const toast           = $('toast');

  let currentRemarks = ''; // remarks attached to the record currently being edited/created

  /* ===================================================
     4. VALIDATION
     =================================================== */
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function todayISO(){
    const d = new Date();
    return d.toISOString().slice(0, 10);
  }

  function validate(data){
    const errors = {};

    if (!data.fullName || data.fullName.trim().length < 2) {
      errors.fullName = 'Enter the patient\u2019s full name.';
    } else if (data.fullName.trim().length > 100) {
      errors.fullName = 'Name is too long.';
    }
    
    
    if (!data.dob) {
      errors.dob = 'Date of birth is required.';
    } else if (data.dob > todayISO()) {
      errors.dob = 'Date of birth cannot be in the future.';
    } else {
      const year = parseInt(data.dob.slice(0,4), 10);
      if (year < 1900) errors.dob = 'Enter a realistic date of birth.';
    }
    const dobInput = document.getElementById("dob");

    const today = new Date().toISOString().split("T")[0];

    dobInput.max = today;

    if (!data.email) {
      errors.email = 'Email address is required.';
    } else if (!EMAIL_RE.test(data.email)) {
      errors.email = 'Enter a valid email address.';
    }

    ['glucose', 'haemoglobin', 'cholesterol'].forEach((field) => {
      const raw = data[field];
      if (raw === '' || raw === null || raw === undefined) {
        errors[field] = 'Required.';
      } else {
        const num = Number(raw);
        if (Number.isNaN(num)) {
          errors[field] = 'Must be numeric.';
        } else if (num <= 0) {
          errors[field] = 'Cannot be negative.';
        } else if (num > 2000) {
          errors[field] = 'Value looks out of range.';
        }
      }
    });

    return errors;
  }

  function clearFieldErrors(){
    ['fullName','dob','email','glucose','haemoglobin','cholesterol'].forEach((f) => {
      $(f).closest('.field').classList.remove('has-error');
      $('err-' + f).textContent = '';
    });
  }

  function showFieldErrors(errors){
    Object.entries(errors).forEach(([field, msg]) => {
      const fieldEl = $(field);
      if (!fieldEl) return;
      fieldEl.closest('.field').classList.add('has-error');
      $('err-' + field).textContent = msg;
    });
  }

  /* ===================================================
     5. API LAYER  (talks to the Python backend)
     =================================================== */
  async function apiList(){
    const res = await fetch(API_BASE);
    if (!res.ok) throw new Error('list failed');
    return res.json();
  }

  async function apiCreate(payload){
    const res = await fetch(API_BASE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('create failed');
    return res.json();
  }

  async function apiUpdate(id, payload){
    const res = await fetch(`${API_BASE}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('update failed');
    return res.json();
  }

  async function apiDelete(id){
    const res = await fetch(`${API_BASE}/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('delete failed');
  }

  /* ---------------------------------------------------
     DEMO MODE fallback — only used if the real backend
     at API_BASE is not reachable, so this page is fully
     demonstrable on its own. A real backend response
     replaces every one of these calls transparently.
     --------------------------------------------------- */
  function demoGenerateRemark(glucose, haemoglobin, cholesterol){
    const flags = [];
    if (glucose >= 126) flags.push('elevated fasting glucose, consistent with a diabetes risk pattern');
    else if (glucose >= 100) flags.push('borderline glucose suggesting prediabetes risk');

    if (haemoglobin < 12) flags.push('low haemoglobin indicating possible anaemia');
    else if (haemoglobin > 17.5) flags.push('elevated haemoglobin worth monitoring');

    if (cholesterol >= 240) flags.push('high cholesterol associated with cardiovascular risk');
    else if (cholesterol >= 200) flags.push('borderline-high cholesterol');

    if (flags.length === 0) {
      return 'All three markers fall within typical reference ranges. No significant risk pattern detected — routine monitoring recommended.';
    }
    return 'AI screening flagged: ' + flags.join('; ') + '. This is a preliminary screening result, not a diagnosis — please consult a physician for confirmation.';
  }

  function demoDelay(ms){ return new Promise((r) => setTimeout(r, ms)); }

  /* ===================================================
     6. RENDERING
     =================================================== */
  function calcAge(dobStr){
    const dob = new Date(dobStr);
    const now = new Date();
    let age = now.getFullYear() - dob.getFullYear();
    const m = now.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
    return age;
  }

  function formatDob(dobStr){
    const d = new Date(dobStr + 'T00:00:00');
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function vitalClass(field, value){
    const v = Number(value);
    if (field === 'glucose') return v >= 126 ? 'is-high' : (v < 70 ? 'is-low' : '');
    if (field === 'haemoglobin') return v < 12 ? 'is-low' : (v > 17.5 ? 'is-high' : '');
    if (field === 'cholesterol') return v >= 240 ? 'is-high' : '';
    return '';
  }

  // Derives a coarse risk tier from raw vitals so the AI remark's
  // visual treatment (rail color) reflects severity at a glance.
  function riskTier(glucose, haemoglobin, cholesterol){
    const g = Number(glucose), h = Number(haemoglobin), c = Number(cholesterol);
    const highCount =
      (g >= 126 ? 1 : 0) +
      (h < 12 || h > 17.5 ? 1 : 0) +
      (c >= 240 ? 1 : 0);
    const borderlineCount =
      (g >= 100 && g < 126 ? 1 : 0) +
      (c >= 200 && c < 240 ? 1 : 0);

    if (highCount >= 1) return 'coral';
    if (borderlineCount >= 1) return 'amber';
    return 'good';
  }

  function escapeHtml(str){
    const div = document.createElement('div');
    div.textContent = str ?? '';
    return div.innerHTML;
  }

  function renderStats(){
    const total = patients.length;
    const flagged = patients.filter((p) => riskTier(p.glucose, p.haemoglobin, p.cholesterol) !== 'good').length;
    const avgGlucose = total
      ? (patients.reduce((sum, p) => sum + Number(p.glucose || 0), 0) / total)
      : null;

    statTotal.textContent = total;
    statFlagged.textContent = flagged;
    statAvgGlucose.textContent = avgGlucose !== null ? avgGlucose.toFixed(0) : '—';
  }

  function render(){
    const term = searchTerm.trim().toLowerCase();
    const filtered = patients.filter((p) =>
      !term ||
      p.fullName.toLowerCase().includes(term) ||
      p.email.toLowerCase().includes(term)
    );

    renderStats();

    ledgerBody.innerHTML = '';

    if (patients.length === 0) {
      emptyState.hidden = false;
      noResultsState.hidden = true;
      $('ledgerTable').style.display = 'none';
      return;
    }

    if (filtered.length === 0) {
      emptyState.hidden = true;
      noResultsState.hidden = false;
      $('ledgerTable').style.display = 'none';
      return;
    }

    emptyState.hidden = true;
    noResultsState.hidden = true;
    $('ledgerTable').style.display = '';

    filtered
      .slice()
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .forEach((p) => {
        const tr = document.createElement('tr');
        const tier = riskTier(p.glucose, p.haemoglobin, p.cholesterol);

        const remarksHtml = p.remarks
          ? `<div class="slip-pill risk-${tier}">
               <svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 1L9.6 6.2L14.9 7.8L9.6 9.4L8 14.7L6.4 9.4L1.1 7.8L6.4 6.2L8 1Z" fill="currentColor"/></svg>
               <span>${escapeHtml(p.remarks)}</span>
             </div>`
          : `<span class="remarks-pending">Not yet analyzed</span>`;

        tr.innerHTML = `
          <td class="col-name">
            <span class="cell-name">${escapeHtml(p.fullName)}</span>
            <span class="cell-email">${escapeHtml(p.email)}</span>
          </td>
          <td class="col-dob">
            <span class="cell-dob">${formatDob(p.dob)}</span>
            <span class="cell-age">${calcAge(p.dob)} yrs</span>
          </td>
          <td class="col-vitals">
            <div class="vitals">
              <div class="vital">
                <span class="vital__label">Glu</span>
                <span class="vital__value ${vitalClass('glucose', p.glucose)}">${Number(p.glucose).toFixed(1)}</span>
              </div>
              <div class="vital">
                <span class="vital__label">Hb</span>
                <span class="vital__value ${vitalClass('haemoglobin', p.haemoglobin)}">${Number(p.haemoglobin).toFixed(1)}</span>
              </div>
              <div class="vital">
                <span class="vital__label">Chol</span>
                <span class="vital__value ${vitalClass('cholesterol', p.cholesterol)}">${Number(p.cholesterol).toFixed(1)}</span>
              </div>
            </div>
          </td>
          <td class="col-remarks remarks-cell">${remarksHtml}</td>
          <td class="col-actions">
            <div class="row-actions">
              <button class="icon-btn" data-action="edit" data-id="${p.id}" aria-label="Edit ${escapeHtml(p.fullName)}">
                <svg viewBox="0 0 20 20" fill="none"><path d="M14.2 2.8a1.7 1.7 0 0 1 2.4 2.4L7.5 14.3l-3.3.8.8-3.3 9.2-9z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
              </button>
              <button class="icon-btn" data-action="delete" data-id="${p.id}" aria-label="Delete ${escapeHtml(p.fullName)}">
                <svg viewBox="0 0 20 20" fill="none"><path d="M4 6h12M8 6V4.5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1V6m-7 0 .6 9.4a1 1 0 0 0 1 .9h4.8a1 1 0 0 0 1-.9L15 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </button>
            </div>
          </td>
        `;
        ledgerBody.appendChild(tr);
      });
  }

  /* ===================================================
     7. PANEL (add / edit) CONTROL
     =================================================== */
  function openPanel(patient){
    editingId = patient ? patient.id : null;
    patientIdInput.value = editingId || '';
    panelTitle.textContent = patient ? 'Edit patient' : 'New patient';

    clearFieldErrors();

    fullNameInput.value    = patient?.fullName ?? '';
    dobInput.value          = patient?.dob ?? '';
    emailInput.value        = patient?.email ?? '';
    glucoseInput.value      = patient?.glucose ?? '';
    haemoglobinInput.value  = patient?.haemoglobin ?? '';
    cholesterolInput.value  = patient?.cholesterol ?? '';
    dobInput.max = todayISO();

    if (patient) {

      currentRemarks = patient.remarks || '';

  if (currentRemarks) {
    showRemarks(
      currentRemarks,
      riskTier(
        patient.glucose,
        patient.haemoglobin,
        patient.cholesterol
      )
    );
  } else {
    resetRemarksBox();
  }

} else {

  currentRemarks = '';
  resetRemarksBox();

}
    scrim.classList.add('is-active');
    panel.classList.add('is-open');
    panel.setAttribute('aria-hidden', 'false');
    setTimeout(() => fullNameInput.focus(), 250);
  }

  function closePanel(){
    scrim.classList.remove('is-active');
    panel.classList.remove('is-open');
    panel.setAttribute('aria-hidden', 'true');
    patientForm.reset();
    clearFieldErrors();
    currentRemarks = '';
    remarksText.textContent = '';
    resetRemarksBox();
    editingId = null;
  }

  function resetRemarksBox(){
    remarksEmpty.hidden = false;
    remarksContent.hidden = true;
    remarksLoading.hidden = true;
  }
  function showRemarksLoading(){
    remarksEmpty.hidden = true;
    remarksContent.hidden = true;
    remarksLoading.hidden = false;
  }
  function showRemarks(text, tier = 'good'){
    remarksEmpty.hidden = true;
    remarksLoading.hidden = true;
    remarksContent.hidden = false;
    remarksText.textContent = text;
    remarksRail.className = 'slip__rail' + (tier !== 'good' ? ' risk-' + tier : '');
  }

  function setSaving(isSaving){
    saveBtn.disabled = isSaving;
    saveBtnLabel.hidden = isSaving;
    saveBtnSpinner.hidden = !isSaving;
  }

  /* ===================================================
     8. TOAST
     =================================================== */
  let toastTimer = null;
  function showToast(message, isError = false){
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.toggle('is-error', isError);
    toast.classList.add('is-visible');
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3200);
  }

  /* ===================================================
     9. EVENT HANDLERS
     =================================================== */
  $('openAddBtn').addEventListener('click', () => openPanel(null));
  $('emptyAddBtn').addEventListener('click', () => openPanel(null));
  $('closePanelBtn').addEventListener('click', closePanel);
  $('cancelBtn').addEventListener('click', closePanel);
  scrim.addEventListener('click', closePanel);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (panel.classList.contains('is-open')) closePanel();
      if (deleteDialog.classList.contains('is-open')) closeDeleteDialog();
    }
  });

  searchInput.addEventListener('input', (e) => {
    searchTerm = e.target.value;
    render();
  });

  ledgerBody.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.dataset.id;
    const patient = patients.find((p) => String(p.id) === String(id));
    if (!patient) return;

    if (btn.dataset.action === 'edit') {
      openPanel(patient);
    } else if (btn.dataset.action === 'delete') {
      openDeleteDialog(patient);
    }
  });

  function openDeleteDialog(patient){
    pendingDeleteId = patient.id;
    deleteDialogText.textContent = `This will permanently remove ${patient.fullName}\u2019s record, including their AI remarks.`;
    deleteScrim.classList.add('is-active');
    deleteDialog.classList.add('is-open');
    deleteDialog.setAttribute('aria-hidden', 'false');
  }
  function closeDeleteDialog(){
    pendingDeleteId = null;
    deleteScrim.classList.remove('is-active');
    deleteDialog.classList.remove('is-open');
    deleteDialog.setAttribute('aria-hidden', 'true');
  }
  $('cancelDeleteBtn').addEventListener('click', closeDeleteDialog);
  deleteScrim.addEventListener('click', closeDeleteDialog);

  $('confirmDeleteBtn').addEventListener('click', async () => {
    if (!pendingDeleteId) return;
    const id = pendingDeleteId;
    try {
      if (USE_DEMO_MODE) {
        await demoDelay(250);
      } else {
        await apiDelete(id);
      }
      patients = patients.filter((p) => String(p.id) !== String(id));
      render();
      showToast('Record deleted.');
    } catch (err) {
      showToast('Could not delete record. Please try again.', true);
    } finally {
      closeDeleteDialog();
    }
  });

  /* ---- form submit: validate -> save -> call AI -> render ---- */
  patientForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors();
    
    const data = {
      fullName: fullNameInput.value.trim(),
      dob: dobInput.value,
      email: emailInput.value.trim(),
      glucose: glucoseInput.value,
      haemoglobin: haemoglobinInput.value,
      cholesterol: cholesterolInput.value,
    };

    const errors = validate(data);
    if (Object.keys(errors).length > 0) {
      showFieldErrors(errors);
      const firstField = $(Object.keys(errors)[0]);
      firstField?.focus();
      return;
    }

    const payload = {
      fullName: data.fullName,
      dob: data.dob,
      email: data.email,
      glucose: Number(data.glucose),
      haemoglobin: Number(data.haemoglobin),
      cholesterol: Number(data.cholesterol),
    };

    setSaving(true);
    showRemarksLoading();

    try {
      let saved;
      if (USE_DEMO_MODE) {
        await demoDelay(900); // simulate network + model latency
        const remarks = demoGenerateRemark(payload.glucose, payload.haemoglobin, payload.cholesterol);
        saved = {
          id: editingId || ('local-' + Date.now()),
          ...payload,
          remarks,
          createdAt: editingId
            ? (patients.find(p => String(p.id) === String(editingId))?.createdAt ?? Date.now())
            : Date.now(),
        };
      } else if (editingId) {
        saved = await apiUpdate(editingId, payload);
      } else {
        saved = await apiCreate(payload);
      }

      patients = await apiList();
      
      render();
      showToast(editingId ? 'Record updated.' : 'Patient added and analyzed.');
      setSaving(false);
      setTimeout(closePanel, 450);
    } catch (err) {
      setSaving(false);
      resetRemarksBox();
      showToast('Something went wrong saving this record. Please try again.', true);
    }
  });

  /* ===================================================
     10. INIT
     =================================================== */
  async function init(){
    try {
      patients = await apiList();
    } catch (err) {
      USE_DEMO_MODE = true;
      patients = seedDemoData();
      console.warn('[Vitalis] Backend not reachable at', API_BASE, '— running in demo mode with sample data.');
    }
    render();
  }

  function seedDemoData(){
    return [
      {
        id: 'demo-1',
        fullName: 'Asha Rao',
        dob: '1989-04-12',
        email: 'asha.rao@example.com',
        glucose: 132,
        haemoglobin: 13.1,
        cholesterol: 248,
        remarks: demoGenerateRemark(132, 13.1, 248),
        createdAt: Date.now() - 86400000 * 2,
      },
      {
        id: 'demo-2',
        fullName: 'Daniel Mensah',
        dob: '1995-11-02',
        email: 'd.mensah@example.com',
        glucose: 91,
        haemoglobin: 15.0,
        cholesterol: 178,
        remarks: demoGenerateRemark(91, 15.0, 178),
        createdAt: Date.now() - 86400000,
      },
      {
        id: 'demo-3',
        fullName: 'Priya Nair',
        dob: '1978-07-23',
        email: 'priya.nair@example.com',
        glucose: 108,
        haemoglobin: 10.8,
        cholesterol: 205,
        remarks: demoGenerateRemark(108, 10.8, 205),
        createdAt: Date.now(),
      },
    ];
  }

  init();
})();
