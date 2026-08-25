const tripDate = new Date('2026-10-04T11:00:00+09:00');
const $ = (id) => document.getElementById(id);

function updateCountdown() {
  const distance = Math.max(0, tripDate - new Date());
  $('days').textContent = String(Math.floor(distance / 86400000)).padStart(2, '0');
  $('hours').textContent = String(Math.floor((distance % 86400000) / 3600000)).padStart(2, '0');
  $('minutes').textContent = String(Math.floor((distance % 3600000) / 60000)).padStart(2, '0');
}
updateCountdown();
setInterval(updateCountdown, 1000);

document.querySelectorAll('#checklist input').forEach((input) => {
  input.checked = localStorage.getItem(`nongmak-${input.dataset.item}`) === 'true';
  input.addEventListener('change', () => localStorage.setItem(`nongmak-${input.dataset.item}`, input.checked));
});

const groceryMemo = $('grocery-memo');
groceryMemo.value = localStorage.getItem('nongmak-grocery-memo') || '';
let saveTimer;
groceryMemo.addEventListener('input', () => {
  $('memo-status').textContent = '저장 중…';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    localStorage.setItem('nongmak-grocery-memo', groceryMemo.value);
    $('memo-status').textContent = '저장됨 ✓';
  }, 300);
});

$('clear-memo').addEventListener('click', () => {
  if (!groceryMemo.value || !confirm('장보기 메모를 모두 지울까요?')) return;
  groceryMemo.value = '';
  localStorage.removeItem('nongmak-grocery-memo');
  $('memo-status').textContent = '비어 있음';
});

const totalCost = $('total-cost');
const savedCost = localStorage.getItem('nongmak-total-cost') || '';
totalCost.value = savedCost;
function updateSplit() {
  const amount = Number(totalCost.value.replace(/[^0-9]/g, '')) || 0;
  totalCost.value = amount ? amount.toLocaleString('ko-KR') : '';
  $('per-person-cost').textContent = `₩${Math.ceil(amount / 5).toLocaleString('ko-KR')}`;
  localStorage.setItem('nongmak-total-cost', amount);
}
totalCost.addEventListener('input', updateSplit);
updateSplit();

function selectVote(button) {
  button.addEventListener('click', () => {
    const choice = button.dataset.vote;
    localStorage.setItem('nongmak-vote', choice);
    $('vote-note').textContent = `“${choice}”에 투표했어요. 저녁이 기대됩니다.`;
    document.querySelectorAll('[data-vote]').forEach((item) => item.classList.toggle('selected', item === button));
  });
}

document.querySelectorAll('[data-vote]').forEach(selectVote);

function addMenu(name, shouldSave = true) {
  const options = document.getElementById('vote-options');
  const customMenus = JSON.parse(localStorage.getItem('nongmak-custom-menus') || '[]');
  if ([...options.querySelectorAll('[data-vote]')].some((item) => item.dataset.vote === name)) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.vote = name;
  button.style.setProperty('--percentage', '0%');
  button.innerHTML = `<span>${String(options.children.length + 1).padStart(2, '0')}</span><strong></strong><em>NEW</em>`;
  button.querySelector('strong').textContent = name;
  options.append(button);
  selectVote(button);
  if (shouldSave) localStorage.setItem('nongmak-custom-menus', JSON.stringify([...customMenus, name]));
}

document.getElementById('add-menu').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = document.getElementById('menu-name');
  const name = input.value.trim();
  if (!name) return;
  addMenu(name);
  input.value = '';
  $('vote-note').textContent = `“${name}”을(를) 메뉴 후보에 추가했어요.`;
});

JSON.parse(localStorage.getItem('nongmak-custom-menus') || '[]').forEach((name) => {
  addMenu(name, false);
});

const savedVote = localStorage.getItem('nongmak-vote');
if (savedVote) {
  const selected = document.querySelector(`[data-vote="${savedVote}"]`);
  if (selected) selected.click();
}

const galleryInput = $('gallery-input');
const gallery = $('photo-gallery');
const galleryNote = $('gallery-note');
let galleryPhotos = JSON.parse(localStorage.getItem('nongmak-gallery') || '[]');

function renderGallery() {
  gallery.replaceChildren();
  if (!galleryPhotos.length) {
    gallery.innerHTML = '<p class="empty-gallery">아직 사진이 없어요.<br />다녀와서 가장 마음에 드는 장면부터 붙여 봐요.</p>';
    return;
  }
  galleryPhotos.forEach((src, index) => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'gallery-photo';
    tile.style.setProperty('--tilt', `${[-2, 2, -1, 3, -3, 1][index % 6]}deg`);
    tile.innerHTML = `<img src="${src}" alt="농막 여행 사진 ${index + 1}" />`;
    tile.addEventListener('click', () => window.open(src, '_blank'));
    gallery.append(tile);
  });
}

function resizePhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const longestSide = 700;
        const scale = Math.min(1, longestSide / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      image.onerror = reject;
      image.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

galleryInput.addEventListener('change', async () => {
  const files = [...galleryInput.files].slice(0, 9 - galleryPhotos.length);
  if (!files.length) { galleryNote.textContent = '사진은 최대 9장까지 추가할 수 있어요.'; return; }
  galleryNote.textContent = '사진을 준비하고 있어요…';
  try {
    const additions = await Promise.all(files.map(resizePhoto));
    galleryPhotos = [...galleryPhotos, ...additions];
    localStorage.setItem('nongmak-gallery', JSON.stringify(galleryPhotos));
    renderGallery();
    galleryNote.textContent = `${galleryPhotos.length}장 저장됨 · 사진을 누르면 크게 볼 수 있어요.`;
  } catch {
    galleryNote.textContent = '사진을 저장하지 못했어요. 다른 사진으로 다시 시도해 주세요.';
  }
  galleryInput.value = '';
});

$('clear-gallery').addEventListener('click', () => {
  if (!galleryPhotos.length || !confirm('갤러리 사진을 모두 지울까요?')) return;
  galleryPhotos = [];
  localStorage.removeItem('nongmak-gallery');
  renderGallery();
  galleryNote.textContent = '갤러리를 비웠어요.';
});

renderGallery();
