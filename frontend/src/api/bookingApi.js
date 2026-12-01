import apiClient from './apiClient';

export const bookingApi = {
  confirmBooking: (slotHoldId) => apiClient.post('/bookings/confirm', { slotHoldId }),
  getMyBookings: () => apiClient.get('/bookings/my-bookings'),
  submitReview: (bookingId, payload) => apiClient.post(`/bookings/${bookingId}/review`, payload),
};

export default bookingApi;
