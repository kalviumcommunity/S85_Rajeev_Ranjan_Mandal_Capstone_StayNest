const key = "staynest-assistant-booking";

export const saveAssistantDraft = (propertyId, trip) => {
  sessionStorage.setItem(key, JSON.stringify({ propertyId, trip }));
};

export const readAssistantDraft = () => {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key));
    return /^[a-f\d]{24}$/i.test(draft?.propertyId || "") && draft.trip ? draft : null;
  } catch {
    return null;
  }
};

export const assistantBookingPath = (propertyId) => `/book/${propertyId}?assistant=1`;

export const resumeAssistantBooking = () => {
  const draft = readAssistantDraft();
  return draft ? assistantBookingPath(draft.propertyId) : "/";
};

export const clearAssistantDraft = () => sessionStorage.removeItem(key);
