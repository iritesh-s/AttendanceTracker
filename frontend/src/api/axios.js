import axios from 'axios';

// 1. Create a base instance
const api = axios.create({
    // Replace with your actual backend URL/port
    baseURL: 'http://localhost:8080/attendance/v1', 
    
    // If your backend sets JWTs via httpOnly cookies, keep this true. 
    // If you are using localStorage for tokens, you can remove this.
    withCredentials: true, 
    
    headers: {
        'Content-Type': 'application/json'
    }
});

// 2. Request Interceptor: Runs BEFORE every request is sent
api.interceptors.request.use(
    (config) => {
        // If you are storing your token in localStorage, grab it here:
        const token = localStorage.getItem('accessToken');
        
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// 3. Response Interceptor: Runs AFTER every response is received
api.interceptors.response.use(
    (response) => {
        // Any status code that lies within the range of 2xx causes this function to trigger
        return response;
    },
    async (error) => {
        // Any status codes that falls outside the range of 2xx causes this function to trigger
        const originalRequest = error.config;

        // If the error is 401 (Unauthorized) and we haven't already retried
        if (error.response && error.response.status === 401 && !originalRequest._retry) {
            originalRequest._retry = true;

            try {
                // If you have a refresh token endpoint, you call it here.
                // Example: await axios.post('http://localhost:8000/api/users/refresh-token', {}, { withCredentials: true });
                
                // If the refresh is successful, update the token in localStorage
                // localStorage.setItem('accessToken', newAccessToken);
                
                // Then re-run the original request with the new token
                // originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
                // return api(originalRequest);

                // For now, if no refresh logic exists, force a logout:
                localStorage.removeItem('accessToken');
                window.location.href = '/login'; // Kick user back to login
                
            } catch (refreshError) {
                // Refresh token failed or expired, kick to login
                localStorage.removeItem('accessToken');
                window.location.href = '/login';
                return Promise.reject(refreshError);
            }
        }

        return Promise.reject(error);
    }
);

export default api;