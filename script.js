/* Family Tree Builder - script.js
   Features:
   - Add/Edit/Delete members with photo
   - LocalStorage persistence
   - Search, Export/Import JSON
   - Download tree as image (html2canvas)
   - Dark/Light theme toggle
*/

// Data store
let members = JSON.parse(localStorage.getItem('familyTree_v1') || '[]');
let editId = null;
let highlighted = null;

// DOM shortcuts
const treeEl = document.getElementById('tree');
const detailsEl = document.getElementById('details');
const nameEl = document.getElementById('name');
const genderEl = document.getElementById('gender');
const dobEl = document.getElementById('dob');
const fatherEl = document.getElementById('father');
const motherEl = document.getElementById('mother');
const previewEl = document.getElementById('preview');
const photoInput = document.getElementById('photo');
const searchInput = document.getElementById('search');

// INITIAL RENDER
refreshParents();
renderTree();
if(members.length===0) detailsEl.innerHTML = 'No members yet — add someone!';

/* ---------- Theme ---------- */
function toggleTheme(){
  document.body.classList.toggle('dark');
}

/* ---------- Photo handling ---------- */
function onPhotoChange(e){
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = () => previewEl.src = reader.result;
  reader.readAsDataURL(file);
}

/* ---------- Save / Edit Member ---------- */
function saveMember(){
  const name = nameEl.value.trim();
  const gender = genderEl.value;
  const dob = dobEl.value || null;
  const father = fatherEl.value || null;
  const mother = motherEl.value || null;
  const photo = previewEl.src || '';

  if(!name) return alert('Name is required');

  // Prevent selecting self as parent (when editing)
  if(editId){
    if(father && Number(father) === editId){ alert("Member cannot be their own father"); return; }
    if(mother && Number(mother) === editId){ alert("Member cannot be their own mother"); return; }
  }

  if(editId){
    // update existing
    const idx = members.findIndex(m=>m.id===editId);
    if(idx===-1){ alert('Member not found'); return; }
    members[idx] = {...members[idx], name, gender, dob, father, mother, photo};
    editId = null;
  } else {
    // create new
    const newMember = {
      id: Date.now(),
      name, gender, dob, father, mother, photo
    };
    members.push(newMember);
  }

  saveToStorage();
  refreshParents();
  renderTree();
  clearForm();
}

/* ---------- Clear / Reset ---------- */
function clearForm(){
  nameEl.value = '';
  genderEl.value = '';
  dobEl.value = '';
  fatherEl.value = '';
  motherEl.value = '';
  previewEl.src = '';
  photoInput.value = '';
  editId = null;
}
function clearAll(){
  if(!confirm('Clear entire tree? This cannot be undone.')) return;
  members = [];
  saveToStorage();
  refreshParents();
  renderTree();
  detailsEl.innerHTML = 'Select a member to view details';
}

/* ---------- Parents dropdown ---------- */
function refreshParents(){
  fatherEl.innerHTML = '<option value="">Select Father</option>';
  motherEl.innerHTML = '<option value="">Select Mother</option>';

  // Show all possible parents. Exclude selecting self during edit in refresh when possible
  members.forEach(m=>{
    const option = `<option value="${m.id}">${m.name}</option>`;
    if(m.gender === 'Male') fatherEl.insertAdjacentHTML('beforeend', option);
    if(m.gender === 'Female') motherEl.insertAdjacentHTML('beforeend', option);
  });

  // if editing, set selected values
  if(editId){
    const member = members.find(m=>m.id===editId);
    if(member){
      fatherEl.value = member.father || '';
      motherEl.value = member.mother || '';
    }
  }
}

/* ---------- Render Tree ---------- */
function renderTree(){
  // find roots (no parents)
  const roots = members.filter(m=>!m.father && !m.mother);
  treeEl.innerHTML = generateTree(roots);
  // reapply search highlight if typing
  if(searchInput.value.trim()) searchMember();
}

/* recursive creation of nested UL/LI */
function generateTree(list){
  if(!list || !list.length) return '';
  let html = '<ul>';
  list.forEach(m=>{
    const children = members.filter(c => (c.father == m.id) || (c.mother == m.id));
    const thumb = m.photo ? `<img src="${m.photo}" class="thumb" alt=""/>` : `<div class="thumb" style="background:linear-gradient(90deg,var(--primary),var(--accent));"></div>`;
    html += `<li id="m${m.id}" onclick="showDetails(${m.id});event.stopPropagation();">
               ${m.photo ? `<img src="${m.photo}" class="thumb" alt="">` : `<div class="thumb"></div>`}
               <span class="name">${escapeHtml(m.name)}</span>
               ${generateTree(children)}
             </li>`;
  });
  html += '</ul>';
  return html;
}

/* ---------- Show details + highlight ---------- */
function showDetails(id){
  // remove previous highlight
  if(highlighted){
    const prev = document.getElementById(highlighted);
    if(prev) prev.classList.remove('highlight');
  }
  highlighted = 'm'+id;
  const current = document.getElementById(highlighted);
  if(current) current.classList.add('highlight');

  const m = members.find(x=>x.id===id);
  if(!m) return;

  const children = members.filter(c => (c.father == id) || (c.mother == id));
  const siblings = members.filter(s => {
    if(!m) return false;
    return ( (s.father && m.father && s.father==m.father) || (s.mother && m.mother && s.mother==m.mother) ) && s.id !== id;
  });

  detailsEl.innerHTML = `
    ${m.photo ? `<img src="${m.photo}" alt="">` : `<div style="width:110px;height:110px;border-radius:50%;background:linear-gradient(90deg,var(--primary),var(--accent));margin-bottom:10px"></div>`}
    <div><b>Name:</b> ${escapeHtml(m.name)}</div>
    <div class="meta"><b>Gender:</b> ${m.gender || 'N/A'}</div>
    <div class="meta"><b>DOB:</b> ${m.dob || 'N/A'}</div>
    <div class="meta"><b>Father:</b> ${members.find(x=>x.id==m.father)?.name || 'N/A'}</div>
    <div class="meta"><b>Mother:</b> ${members.find(x=>x.id==m.mother)?.name || 'N/A'}</div>
    <div class="meta"><b>Children:</b> ${children.map(c=>c.name).join(', ') || 'None'}</div>
    <div class="meta"><b>Siblings:</b> ${siblings.map(s=>s.name).join(', ') || 'None'}</div>
    <div style="margin-top:12px">
      <button onclick="editMember(${m.id})">Edit</button>
      <button onclick="deleteMember(${m.id})" style="background:#ef4444;margin-left:8px">Delete</button>
    </div>
  `;
}

/* ---------- Edit & Delete ---------- */
function editMember(id){
  const m = members.find(x=>x.id===id);
  if(!m) return alert('Member not found');
  editId = id;
  nameEl.value = m.name;
  genderEl.value = m.gender || '';
  dobEl.value = m.dob || '';
  previewEl.src = m.photo || '';
  refreshParents(); // populate selects and set values
}

function deleteMember(id){
  if(!confirm('Delete this member?')) return;
  // remove member
  members = members.filter(m => m.id !== id);
  // remove references from children (set parent to null)
  members.forEach(m=>{
    if(m.father == id) m.father = null;
    if(m.mother == id) m.mother = null;
  });
  saveToStorage();
  refreshParents();
  renderTree();
  detailsEl.innerHTML = 'Select a member to view details';
}

/* ---------- LocalStorage ---------- */
function saveToStorage(){
  localStorage.setItem('familyTree_v1', JSON.stringify(members));
}

/* ---------- Search ---------- */
function searchMember(){
  const q = searchInput.value.trim().toLowerCase();
  if(!q){
    // show all
    document.querySelectorAll('#tree li').forEach(li => li.style.display = 'flex');
    return;
  }
  document.querySelectorAll('#tree li').forEach(li=>{
    const text = li.innerText.toLowerCase();
    li.style.display = text.includes(q) ? 'flex' : 'none';
  });
}

/* ---------- Export / Import ---------- */
function exportTree(){
  const data = JSON.stringify(members, null, 2);
  const blob = new Blob([data], {type: 'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'family-tree.json'; a.click();
  URL.revokeObjectURL(url);
}

function importTree(e){
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const imported = JSON.parse(reader.result);
      if(!Array.isArray(imported)) throw new Error('Invalid format');
      // basic validation: ensure objects have id & name
      if(imported.some(it => typeof it.id === 'undefined' || typeof it.name === 'undefined')){
        throw new Error('Invalid member format');
      }
      members = imported;
      // re-save and re-render
      saveToStorage();
      refreshParents();
      renderTree();
      detailsEl.innerHTML = 'Imported tree successfully';
    } catch (err){
      alert('Import failed: ' + err.message);
    }
  };
  reader.readAsText(file);
  // clear input so same file can be imported again if needed
  e.target.value = '';
}

/* ---------- Download tree as image ---------- */
function downloadTreeImage(){
  const el = document.querySelector('.tree-area');
  if(!el) return alert('Tree area not found');
  html2canvas(el, {scale:1.5, backgroundColor: null}).then(canvas=>{
    const link = document.createElement('a');
    link.download = 'family-tree.png';
    link.href = canvas.toDataURL();
    link.click();
  }).catch(err => alert('Failed to create image: ' + err.message));
}

/* ---------- Utils ---------- */
function escapeHtml(text){
  if(!text) return '';
  return text.replace(/[&<>"']/g, (m)=> ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#039;"}[m]));
}

//Improved Family Tree Builder (vanilla JS) with drag-and-drop parent linking
