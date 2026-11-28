// Lesson 5-browser-extension/2-forms-browsers-local-storage
// Explicit feature detection for Web Storage (localStorage) and Fetch API,
// plus login/registration credential form validation without faking missing APIs.

(function initCarbonTriggerPopup() {
	const form = document.querySelector('.form-data');
	const regionInput = document.querySelector('.region-name');
	const apiKeyInput = document.querySelector('.api-key');
	const submitBtn = document.querySelector('.search-btn');
	const fallbackBanner = document.getElementById('feature-fallback');

	const errors = document.querySelector('.errors');
	const loading = document.querySelector('.loading');
	const results = document.querySelector('.result-container');
	const usage = document.querySelector('.carbon-usage');
	const fossilfuel = document.querySelector('.fossil-fuel');
	const myregion = document.querySelector('.my-region');
	const clearBtn = document.querySelector('.clear-btn');

	if (!form || !regionInput || !apiKeyInput || !submitBtn) {
		return;
	}

	function detectSupportedFeatures() {
		const missing = [];

		let storageAvailable = false;
		try {
			if (
				typeof window.localStorage !== 'undefined' &&
				window.localStorage !== null &&
				typeof window.localStorage.getItem === 'function' &&
				typeof window.localStorage.setItem === 'function' &&
				typeof window.localStorage.removeItem === 'function'
			) {
				const probeKey = '__carbon_trigger_storage_probe__';
				window.localStorage.setItem(probeKey, '1');
				storageAvailable = window.localStorage.getItem(probeKey) === '1';
				window.localStorage.removeItem(probeKey);
			}
		} catch (_err) {
			storageAvailable = false;
		}

		if (!storageAvailable) {
			missing.push('localStorage (Web Storage API)');
		}

		if (typeof window.fetch !== 'function') {
			missing.push('fetch (Fetch API)');
		}

		return {
			supported: missing.length === 0,
			missing,
		};
	}

	function applyUnsupportedFallback(missingFeatures) {
		form.dataset.featureSupported = 'false';
		regionInput.disabled = true;
		apiKeyInput.disabled = true;
		submitBtn.disabled = true;
		if (clearBtn) {
			clearBtn.hidden = true;
			clearBtn.disabled = true;
		}
		if (loading) loading.hidden = true;
		if (results) results.hidden = true;

		if (fallbackBanner) {
			fallbackBanner.hidden = false;
			fallbackBanner.textContent =
				'Unsupported browser feature: ' +
				missingFeatures.join(' and ') +
				' unavailable in this browser context. Credential persistence and form submission are disabled.';
		}
	}

	function validateCredentials(rawRegion, rawApiKey) {
		const cleanRegion = String(rawRegion || '').trim();
		const cleanApiKey = String(rawApiKey || '').trim();

		regionInput.classList.remove('input-invalid');
		apiKeyInput.classList.remove('input-invalid');

		if (!cleanRegion || !/^[A-Za-z]{2,10}(-[A-Za-z0-9]{1,10})?$/.test(cleanRegion)) {
			regionInput.classList.add('input-invalid');
			return {
				valid: false,
				message: 'Please enter a valid region code (for example, IN, FR, or US-CA).',
			};
		}

		if (!cleanApiKey) {
			apiKeyInput.classList.add('input-invalid');
			return {
				valid: false,
				message: 'Please enter a non-empty API key before submitting.',
			};
		}

		return {
			valid: true,
			region: cleanRegion.toUpperCase(),
			apiKey: cleanApiKey,
		};
	}

	async function displayCarbonUsage(apiKey, regionName) {
		try {
			const endpoint =
				'https://api.co2signal.com/v1/latest?countryCode=' +
				encodeURIComponent(regionName);
			const response = await window.fetch(endpoint, {
				method: 'GET',
				headers: {
					'auth-token': apiKey,
					'Content-Type': 'application/json',
				},
			});

			if (!response.ok) {
				throw new Error('API request failed: ' + response.status);
			}

			const payload = await response.json();
			const carbonData = payload && payload.data;
			if (
				!carbonData ||
				typeof carbonData.carbonIntensity !== 'number' ||
				typeof carbonData.fossilFuelPercentage !== 'number'
			) {
				throw new Error('Malformed carbon usage response');
			}

			const carbonIntensity = Math.round(carbonData.carbonIntensity);
			if (loading) loading.hidden = true;
			form.hidden = true;
			if (myregion) myregion.textContent = regionName;
			if (usage) {
				usage.textContent =
					carbonIntensity + ' grams (grams CO2 emitted per kilowatt hour)';
			}
			if (fossilfuel) {
				fossilfuel.textContent =
					carbonData.fossilFuelPercentage.toFixed(2) +
					'% (percentage of fossil fuels used to generate electricity)';
			}
			if (results) results.hidden = false;
			if (clearBtn) clearBtn.hidden = false;

			if (
				typeof window.chrome !== 'undefined' &&
				window.chrome &&
				window.chrome.runtime &&
				typeof window.chrome.runtime.sendMessage === 'function'
			) {
				window.chrome.runtime.sendMessage({
					action: 'updateIcon',
					value: { color: carbonIntensity <= 150 ? '#2AA364' : '#F5EB4D' },
				});
			}
		} catch (_error) {
			if (loading) loading.hidden = true;
			if (results) results.hidden = true;
			form.hidden = false;
			if (errors) {
				errors.textContent =
					"Sorry, we couldn't fetch data for that region. Please check your API key and region code.";
			}
		}
	}

	function setUpUser(apiKey, regionName) {
		window.localStorage.setItem('apiKey', apiKey);
		window.localStorage.setItem('regionName', regionName);
		if (loading) loading.hidden = false;
		if (errors) errors.textContent = '';
		if (clearBtn) clearBtn.hidden = false;
		displayCarbonUsage(apiKey, regionName);
	}

	function handleSubmit(e) {
		e.preventDefault();
		const status = detectSupportedFeatures();
		if (!status.supported) {
			applyUnsupportedFallback(status.missing);
			return;
		}
		const check = validateCredentials(regionInput.value, apiKeyInput.value);
		if (!check.valid) {
			if (errors) errors.textContent = check.message;
			return;
		}
		setUpUser(check.apiKey, check.region);
	}

	function reset(e) {
		e.preventDefault();
		const status = detectSupportedFeatures();
		if (!status.supported) {
			applyUnsupportedFallback(status.missing);
			return;
		}
		window.localStorage.removeItem('regionName');
		init();
	}

	function init() {
		const status = detectSupportedFeatures();
		if (!status.supported) {
			applyUnsupportedFallback(status.missing);
			return;
		}

		form.dataset.featureSupported = 'true';
		if (fallbackBanner) {
			fallbackBanner.hidden = true;
			fallbackBanner.textContent = '';
		}
		regionInput.disabled = false;
		apiKeyInput.disabled = false;
		submitBtn.disabled = false;
		if (clearBtn) clearBtn.disabled = false;

		const storedApiKey = window.localStorage.getItem('apiKey');
		const storedRegion = window.localStorage.getItem('regionName');

		if (storedApiKey === null || storedRegion === null) {
			form.hidden = false;
			if (results) results.hidden = true;
			if (loading) loading.hidden = true;
			if (clearBtn) clearBtn.hidden = true;
			if (errors) errors.textContent = '';
		} else {
			form.hidden = true;
			if (results) results.hidden = true;
			if (clearBtn) clearBtn.hidden = false;
			displayCarbonUsage(storedApiKey, storedRegion);
		}
	}

	form.addEventListener('submit', handleSubmit);
	if (clearBtn) {
		clearBtn.addEventListener('click', reset);
	}

	init();
})();
