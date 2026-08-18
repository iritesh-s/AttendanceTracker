import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Courses from './pages/Courses';
import Dashboard from './pages/Dashboard';
import SemesterCalendarPage from './pages/SemesterCalanderPage';
import CourseAttendanceDetails from './pages/CourseAttendanceDetails';
import Auth from './pages/Auth';
import Semesters from './pages/Semesters';
import {GoogleOAuthProvider} from '@react-oauth/google'
import GoogleLogin from './pages/GoogleLogin';

const GOOGLE_CLIENT_ID = import.meta.env?.VITE_GOOGLE_CLIENT_ID || "" ;
const GoogleAuthWrapper = () =>{
    return (<GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
                <GoogleLogin></GoogleLogin>
            </GoogleOAuthProvider>)
} 
function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Routes>
                    {/* Public Routes */}
                    <Route path="/auth" element={<Auth />} />
                    <Route path="/auth/google" element={<GoogleAuthWrapper />} />

                    {/* Protected Routes Wrapped in Layout */}
                    <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route path="/courses" element={<Courses />} />
                        <Route path="/calendar" element={<SemesterCalendarPage />} />
                        <Route path="/semesters" element={<Semesters />} />
                        <Route path="/courses/:semesterNumber/:courseCode/attendance" element={<CourseAttendanceDetails />} />
                    </Route>

                    {/* Redirect root to dashboard */}
                    <Route path="/" element={<Navigate to="/dashboard" replace />} />
                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
}

export default App;