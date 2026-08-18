import axios from 'axios';

const api = axios.create({
    baseURL: 'http://localhost:8080/attendance/v1', 
    withCredentials: true, 
    headers: {
        'Content-Type': 'application/json'
    }
});



api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        if (error.response?.status === 401 && !originalRequest._retry) {
            originalRequest._retry = true;

            try {
                // You don't need to send anything in the body 
                // if the server is reading the refresh token from the cookie
                await axios.post('http://localhost:8080/attendance/v1/auth/refresh-token', {}, { 
                    withCredentials: true 
                });

                // Simply retry the original request
                return api(originalRequest);
                
            } catch (refreshError) {
                // If refresh fails, the cookie is invalid/expired
                return Promise.reject(refreshError);
            }
        }
        return Promise.reject(error);
    }
);

export const googleAuth = (code) => api.get(`/auth/google?code=${code}`) //! edit this
export default api;