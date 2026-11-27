import { api } from './api-client.js';

function setFeedback(element, message, kind = 'hint') {
  if (!element) return;
  element.textContent = message;
  element.className = `field-feedback ${kind}`;
}

export function setupCepField(form) {
  const cepInput = form.querySelector('#cep');
  const searchButton = form.querySelector('#cep-search');
  const feedback = form.querySelector('#cep-feedback');
  if (!cepInput) return { lookup: async () => {} };

  let lastQuery = '';
  let pending = false;
  let timer = null;

  async function lookup(force = false) {
    const digits = cepInput.value.replace(/\D/g, '');
    if (digits.length !== 8) {
      setFeedback(feedback, 'Digite os 8 números do CEP para buscar o endereço.', 'hint');
      return;
    }
    if (!force && digits === lastQuery) return;
    if (pending) return;

    pending = true;
    if (searchButton) searchButton.disabled = true;
    setFeedback(feedback, 'Buscando endereço...', 'hint');

    try {
      const { address } = await api(`/cep?cep=${digits}`);
      lastQuery = digits;
      const street = [address.street, address.neighborhood].filter(Boolean).join(', ');
      const addressInput = form.querySelector('#address');
      const cityInput = form.querySelector('#city');
      const stateInput = form.querySelector('#state');
      if (addressInput) addressInput.value = street;
      if (cityInput) cityInput.value = address.city || '';
      if (stateInput) stateInput.value = address.state || '';
      setFeedback(feedback, 'Endereço encontrado! Confira e complete o número.', 'success');
    } catch (error) {
      setFeedback(feedback, error.message, 'error');
    } finally {
      pending = false;
      if (searchButton) searchButton.disabled = false;
    }
  }

  cepInput.addEventListener('input', () => {
    const digits = cepInput.value.replace(/\D/g, '').slice(0, 8);
    if (cepInput.value !== digits) cepInput.value = digits;
    lastQuery = '';
    clearTimeout(timer);
    if (digits.length === 8) timer = setTimeout(lookup, 350);
  });

  cepInput.addEventListener('blur', () => {
    clearTimeout(timer);
    lookup();
  });

  if (searchButton) {
    searchButton.addEventListener('click', (event) => {
      event.preventDefault();
      clearTimeout(timer);
      lookup(true);
    });
  }

  return { lookup };
}
