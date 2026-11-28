/*The solution to draggable elements was inspired by w3schools solution on creating a [Draggable HTML Element](https://www.w3schools.com/howto/howto_js_draggable.asp).*/

dragElement(document.getElementById('plant1'));
dragElement(document.getElementById('plant2'));
dragElement(document.getElementById('plant3'));
dragElement(document.getElementById('plant4'));
dragElement(document.getElementById('plant5'));
dragElement(document.getElementById('plant6'));
dragElement(document.getElementById('plant7'));
dragElement(document.getElementById('plant8'));
dragElement(document.getElementById('plant9'));
dragElement(document.getElementById('plant10'));
dragElement(document.getElementById('plant11'));
dragElement(document.getElementById('plant12'));
dragElement(document.getElementById('plant13'));
dragElement(document.getElementById('plant14'));

/*"A closure is the combination of a function bundled together (enclosed) 
with references to its surrounding state (the lexical environment). 
In other words, a closure gives you access to an outer function’s scope 
from an inner function." Create a closure so that you can track the dragged element*/

function dragElement(terrariumElement) {
	//set 4 positions for positioning on the screen
	let pos1 = 0,
		pos2 = 0,
		pos3 = 0,
		pos4 = 0;
	terrariumElement.onpointerdown = pointerDrag;

	function pointerDrag(e) {
		e.preventDefault();
		console.log(e);
		// get the initial mouse cursor position for pos3 and pos4
		pos3 = e.clientX;
		pos4 = e.clientY;
		// when the mouse moves, start the drag
		document.onpointermove = elementDrag;
		// when the mouse is lifted, stop the drag
		document.onpointerup = stopElementDrag;
	}

	function elementDrag(e) {
		// calculate the new cursor position
		// pos1 = where the Xmouse WAS - where it IS
		pos1 = pos3 - e.clientX;
		// pos2 = where the Ymouse WAS - where it IS
		pos2 = pos4 - e.clientY;
		//reset pos3 to current location of Xmouse
		pos3 = e.clientX;
		//reset pos4 to current location of Ymouse
		pos4 = e.clientY;
		console.log(pos1, pos2, pos3, pos4);
		// set the element's new position:
		terrariumElement.style.top = terrariumElement.offsetTop - pos2 + 'px';
		terrariumElement.style.left = terrariumElement.offsetLeft - pos1 + 'px';
	}

	function stopElementDrag() {
		// stop calculating when mouse is released
		document.onpointerup = null;
		document.onpointermove = null;
	}
}

// ---------------------------------------------------------------------------
// Static asset fallback & empty-container state handling (R59-T029)
// ---------------------------------------------------------------------------

function updateTerrariumStatus() {
	const banner = document.getElementById('asset-status');
	const failedHolders = document.querySelectorAll('.plant-holder.has-asset-error');
	const containers = [
		document.getElementById('left-container'),
		document.getElementById('right-container'),
	].filter(Boolean);

	let emptyContainerCount = 0;
	for (const container of containers) {
		const holders = container.querySelectorAll('.plant-holder');
		let emptyNotice = container.querySelector('.container-empty-message');
		if (holders.length === 0) {
			emptyContainerCount += 1;
			if (!emptyNotice) {
				emptyNotice = document.createElement('p');
				emptyNotice.className = 'container-empty-message';
				emptyNotice.textContent = 'No plants available in this tray.';
				container.appendChild(emptyNotice);
			}
		} else if (emptyNotice) {
			emptyNotice.remove();
		}
	}

	if (!banner) return;

	if (failedHolders.length > 0) {
		const ids = Array.from(failedHolders).map(
			(holder) => holder.querySelector('img.plant')?.id || 'plant'
		);
		banner.hidden = false;
		banner.textContent = `Plant image unavailable (${ids.join(', ')}) — showing readable text fallback.`;
	} else if (emptyContainerCount > 0) {
		banner.hidden = false;
		banner.textContent = 'One or more plant trays have no plants loaded.';
	} else {
		banner.hidden = true;
		banner.textContent = '';
	}
}

function markPlantFailed(img) {
	if (!img) return;
	const holder = img.closest('.plant-holder');
	if (!holder) return;
	holder.classList.add('has-asset-error');
	let badge = holder.querySelector('.plant-fallback');
	if (!badge) {
		badge = document.createElement('span');
		badge.className = 'plant-fallback';
		badge.setAttribute('role', 'img');
		const label = img.id ? img.id.replace(/^plant/, 'Plant ') : 'Plant';
		badge.textContent = `${label} unavailable`;
		badge.setAttribute('aria-label', `${label} image unavailable`);
		holder.appendChild(badge);
	}
	updateTerrariumStatus();
}

function markPlantLoaded(img) {
	if (!img) return;
	const holder = img.closest('.plant-holder');
	if (!holder) return;
	holder.classList.remove('has-asset-error');
	const badge = holder.querySelector('.plant-fallback');
	if (badge) badge.remove();
	updateTerrariumStatus();
}

function bindPlantAssetFallbacks() {
	const plants = document.querySelectorAll('#plant-selection img.plant');
	for (const img of plants) {
		if (!img.dataset.originalSrc) {
			img.dataset.originalSrc = img.getAttribute('src') || '';
		}
		if (!img.__fallbackWired) {
			img.__fallbackWired = true;
			img.addEventListener('error', () => markPlantFailed(img));
			img.addEventListener('load', () => {
				if (img.naturalWidth > 0) {
					markPlantLoaded(img);
				}
			});
		}
		if (img.complete) {
			if (img.naturalWidth === 0) {
				markPlantFailed(img);
			} else {
				markPlantLoaded(img);
			}
		}
	}
	updateTerrariumStatus();
}

window.refreshTerrariumState = updateTerrariumStatus;
window.retryFailedPlantAssets = function retryFailedPlantAssets() {
	const failedImages = document.querySelectorAll(
		'.plant-holder.has-asset-error img.plant'
	);
	const cacheBust = Date.now();
	for (const img of failedImages) {
		const baseSrc = (img.dataset.originalSrc || img.getAttribute('src') || '').split('?')[0];
		img.setAttribute('src', `${baseSrc}?retry=${cacheBust}`);
	}
};

bindPlantAssetFallbacks();

