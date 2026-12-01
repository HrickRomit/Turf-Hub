import apiClient from './apiClient';

export const ownerApi = {
  getDashboard: (turfId) =>
    apiClient.get('/owner/dashboard', { params: turfId ? { turfId } : {} }),
  createTurf: (data) => apiClient.post('/owner/turfs', data),
  getTurfSlots: (turfId, date) =>
    apiClient.get(`/owner/turfs/${turfId}/slots`, { params: { date } }),
  toggleSlotBlock: (turfId, slot) =>
    apiClient.post(`/owner/turfs/${turfId}/slots/block`, slot),
  createWalkIn: (turfId, payload) =>
    apiClient.post(`/owner/turfs/${turfId}/slots/walk-in`, payload),
  updateRates: (turfId, payload) =>
    apiClient.patch(`/owner/turfs/${turfId}/rates`, payload),
  getBookingsAndReviews: (turfId, status = 'ALL') =>
    apiClient.get('/owner/bookings', { params: { turfId, status } }),
  updateBookingStatus: (bookingId, status) =>
    apiClient.patch(`/owner/bookings/${bookingId}/status`, { status }),
  updateReview: (reviewId, payload) =>
    apiClient.patch(`/owner/reviews/${reviewId}`, payload),
};

export default ownerApi;
