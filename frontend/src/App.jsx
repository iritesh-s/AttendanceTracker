import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Login from './pages/Login';
import Settings from './pages/Settings';
import Courses from './pages/Courses';
import Dashboard from './pages/Dashboard';
import SemesterCalendarPage from './pages/SemesterCalanderPage';
import CourseAttendanceDetails from './pages/CourseAttendanceDetails';
// Temporary placeholder pages

function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Routes>
                    {/* Public Routes */}
                    <Route path="/login" element={<Login />} />

                    {/* Protected Routes Wrapped in Layout */}
                    <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route path="/courses" element={<Courses />} />
                        <Route path="/calendar" element={<SemesterCalendarPage />} />
                        <Route path="/settings" element={<Settings />} />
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