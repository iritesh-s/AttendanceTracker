import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios'; // Adjust path to your API instance

const Dashboard = () => {
    const [selectedSemNumber, setSelectedSemNumber] = useState(1);
    
    // Data states
    const [semesterData, setSemesterData] = useState(null);
    const [todaySchedule, setTodaySchedule] = useState(null);
    
    // UI states
    const [loading, setLoading] = useState(true);
    const [semError, setSemError] = useState(null);
    const [actionLoading, setActionLoading] = useState(null); // Tracks which slot is being updated

    // Fetch Today's Schedule on initial mount
    useEffect(() => {
        fetchTodaysSchedule();
    }, []);

    // Re-fetch Semester Dashboard data whenever the selected semester changes
    useEffect(() => {
        fetchSemesterDashboard(selectedSemNumber);
    }, [selectedSemNumber]);

    const fetchSemesterDashboard = async (semNum) => {
        setSemError(null);
        try {
            const response = await api.get(`/attendanceEngine/dashboard/${semNum}`);
            console.log(response.data.data);
            setSemesterData(response.data?.data || null);
        } catch (err) {
            console.error('Error fetching semester dashboard:', err.response);
            setSemError(err.response?.data?.message || `Semester ${semNum} not found or has no data.`);
            setSemesterData(null);
        } finally {
            setLoading(false);
        }
    };

    const fetchTodaysSchedule = async () => {
        try {
            const response = await api.get('/attendanceEngine/todaySchedule');
            const data = response.data?.data;
            console.log('Today Schedule' ,data)
            if (data && Array.isArray(data.classes)) {
                setTodaySchedule(data);
            } else {
                setTodaySchedule({ classes: [] });
            }
        } catch (err) {
            console.error('Error fetching today schedule:', err);
            setTodaySchedule({ classes: [] });
        }
    };

    const handleMarkAttendance = async (courseId, slot, type) => {
        setActionLoading(`${courseId}-${slot}`);
        try {
            await api.post('/attendance/mark', {
                course: courseId,
                slot: slot,
                type: type,
                date: new Date().toISOString()
            });
            
            await Promise.all([
                fetchTodaysSchedule(),
                fetchSemesterDashboard(selectedSemNumber)
            ]);
        } catch (err) {
            console.error('Failed to mark attendance:', err);
            alert(err.response?.data?.message || 'Failed to mark attendance');
        } finally {
            setActionLoading(null);
        }
    };

    const handleDeleteLog = async (logId, courseId, slot) => {
        setActionLoading(`${courseId}-${slot}`);
        try {
            await api.delete(`/attendance/${logId}`);
            
            await Promise.all([
                fetchTodaysSchedule(),
                fetchSemesterDashboard(selectedSemNumber)
            ]);
        } catch (err) {
            console.error('Failed to clear attendance log:', err);
            alert(err.response?.data?.message || 'Failed to clear attendance');
        } finally {
            setActionLoading(null);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <div className="p-6 max-w-6xl mx-auto space-y-6">
            {/* Header & Semester Selector */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Semester Dashboard</h1>
                    <p className="text-sm text-gray-500 mt-0.5">Overview of active attendance metrics and current courses.</p>
                </div>

                <div className="flex items-center gap-2">
                    <label className="text-sm font-semibold text-gray-700">Select Semester:</label>
                    <select
                        value={selectedSemNumber}
                        onChange={(e) => setSelectedSemNumber(Number(e.target.value))}
                        className="p-2 border rounded-md text-sm font-bold bg-gray-50 text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((num) => (
                            <option key={num} value={num}>Semester {num}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Error Banner when Semester is not registered */}
            {semError && (
                <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-lg text-sm flex justify-between items-center">
                    <span>{semError}</span>
                    <Link to="/courses" className="font-semibold underline hover:text-amber-900">
                        Manage Semesters &rarr;
                    </Link>
                </div>
            )}

            {/* Top Stat Cards */}
            {semesterData && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Overall Attendance */}
                    <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-100">
                        <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">Overall Attendance</span>
                        <div className="flex items-baseline gap-2 mt-2">
                            <span className={`text-3xl font-extrabold ${
                                semesterData.overallPercentage < 75 ? 'text-red-600' : 'text-emerald-600'
                            }`}>
                                {semesterData.overallPercentage}%
                            </span>
                        </div>
                        <p className="text-xs text-gray-400 mt-1">Target threshold: 75%</p>
                    </div>

                    {/* Total Conducted */}
                    <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-100">
                        <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">Classes Conducted</span>
                        <div className="text-3xl font-extrabold text-gray-800 mt-2">
                            {semesterData.globalStats?.totalConducted || 0}
                        </div>
                        <p className="text-xs text-gray-400 mt-1">Total held classes to date</p>
                    </div>

                    {/* Classes Attended */}
                    <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-100">
                        <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">Classes Present</span>
                        <div className="text-3xl font-extrabold text-emerald-600 mt-2">
                            {semesterData.globalStats?.totalPresent || 0}
                        </div>
                        <p className="text-xs text-emerald-600 mt-1 font-medium">Attended classes</p>
                    </div>

                    {/* Classes Missed */}
                    <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-100">
                        <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">Classes Missed</span>
                        <div className="text-3xl font-extrabold text-red-500 mt-2">
                            {semesterData.globalStats?.totalAbsent || 0}
                        </div>
                        <p className="text-xs text-red-500 mt-1 font-medium">Absences logged</p>
                    </div>
                </div>
            )}

            {/* Main Content Grid: Course Summary & Today's Schedule */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Left Column (2 Cols): Course-wise Breakdown */}
                <div className="lg:col-span-2 bg-white rounded-lg shadow-sm border border-gray-100 p-6">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-lg font-bold text-gray-800">
                            Course Attendance (Sem {selectedSemNumber})
                        </h2>
                        <span className="text-xs font-semibold bg-gray-100 text-gray-600 px-2.5 py-1 rounded-full">
                            {semesterData?.totalCourses || 0} Courses
                        </span>
                    </div>

                    {!semesterData || !semesterData.courses || semesterData.courses.length === 0 ? (
                        <div className="p-8 text-center bg-gray-50 rounded-lg border border-dashed text-gray-500 text-sm">
                            No course summaries found for Semester {selectedSemNumber}.
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {semesterData.courses.map((course) => (
                                <div key={course.courseId} className="p-4 rounded-lg border border-gray-100 hover:border-gray-200 bg-gray-50/50 transition">
                                    <div className="flex justify-between items-start mb-2">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="font-bold text-gray-900">{course.courseCode}</span>
                                                {course.isAtRisk && (
                                                    <span className="bg-red-100 text-red-700 text-xs px-2 py-0.5 rounded-full font-bold">
                                                        ⚠️ At Risk (&lt;75%)
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-sm text-gray-600 font-medium">{course.courseName}</p>
                                        </div>
                                        <div className="text-right">
                                            <span className={`text-lg font-bold ${
                                                course.percentage < 75 ? 'text-red-600' : 'text-emerald-600'
                                            }`}>
                                                {course.percentage}%
                                            </span>
                                        </div>
                                    </div>

                                    {/* Attendance Visual Bar */}
                                    <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden my-2">
                                        <div 
                                            className={`h-full transition-all duration-300 ${
                                                course.percentage < 75 ? 'bg-red-500' : 'bg-emerald-500'
                                            }`}
                                            style={{ width: `${Math.min(course.percentage, 100)}%` }}
                                        />
                                    </div>

                                    <div className="flex justify-between text-xs text-gray-500 mt-1">
                                        <span>Conducted: <strong>{course.conducted}</strong></span>
                                        <span>Present: <strong className="text-emerald-600">{course.present}</strong></span>
                                        <span>Absent: <strong className="text-red-500">{course.absent}</strong></span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Right Column (1 Col): Today's Schedule */}
                <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6 flex flex-col justify-between">
                    <div>
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-lg font-bold text-gray-800">Today's Schedule</h2>
                            {todaySchedule?.day && (
                                <span className="text-xs font-semibold bg-blue-50 text-blue-600 px-2.5 py-1 rounded-full">
                                    {todaySchedule.day}
                                </span>
                            )}
                        </div>

                        {!todaySchedule?.classes || todaySchedule.classes.length === 0 ? (
                            <div className="p-8 text-center bg-gray-50 rounded-lg border border-dashed text-gray-500 text-sm">
                                No classes scheduled for today.
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {todaySchedule.classes.map((cls, index) => {
                                    const isUpdating = actionLoading === `${cls.courseId}-${cls.slot}`;

                                    return (
                                        <div key={index} className="p-3 border rounded-lg flex flex-col sm:flex-row sm:items-center justify-between hover:bg-gray-50 transition gap-3">
                                            <div>
                                                <span className="text-xs font-bold bg-gray-100 text-gray-700 px-2 py-0.5 rounded border">
                                                    Slot: {cls.slot}
                                                </span>
                                                <h4 className="font-semibold text-sm text-gray-800 mt-1">{cls.courseCode}</h4>
                                                <p className="text-xs text-gray-500 truncate max-w-[150px]">{cls.courseName}</p>
                                            </div>

                                            {/* Interactive Controls */}
                                            <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-md border">
                                                {isUpdating ? (
                                                    <div className="px-6 py-1 text-xs text-gray-500 font-semibold animate-pulse">
                                                        Updating...
                                                    </div>
                                                ) : (
                                                    <>
                                                        {cls.logId ? (
                                                            <div className="flex items-center gap-2">
                                                                <span className={`text-xs px-3 py-1 rounded-sm font-bold ${
                                                                    cls.status === 'Absent' ? 'bg-red-100 text-red-800' 
                                                                    : cls.status === 'Cancelled' ? 'bg-gray-300 text-gray-800'
                                                                    : 'bg-emerald-100 text-emerald-800'
                                                                }`}>
                                                                    Marked {cls.status}
                                                                </span>
                                                                <button 
                                                                    onClick={() => handleDeleteLog(cls.logId, cls.courseId, cls.slot)}
                                                                    title="Clear this record"
                                                                    className="text-gray-400 hover:text-red-500 font-bold px-1"
                                                                >
                                                                    &times;
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <>
                                                                <button 
                                                                    onClick={() => handleMarkAttendance(cls.courseId, cls.slot, 'Present')}
                                                                    className="text-xs font-semibold px-2.5 py-1 rounded bg-white text-emerald-700 hover:bg-emerald-50 border border-transparent hover:border-emerald-200 transition shadow-sm"
                                                                >
                                                                    Present
                                                                </button>
                                                                <button 
                                                                    onClick={() => handleMarkAttendance(cls.courseId, cls.slot, 'Absent')}
                                                                    className="text-xs font-semibold px-2.5 py-1 rounded bg-white text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition shadow-sm"
                                                                >
                                                                    Absent
                                                                </button>
                                                                <button 
                                                                    onClick={() => handleMarkAttendance(cls.courseId, cls.slot, 'Cancelled')}
                                                                    className="text-xs font-semibold px-2.5 py-1 rounded bg-white text-gray-600 hover:bg-gray-200 border border-transparent hover:border-gray-300 transition shadow-sm"
                                                                >
                                                                    Cancel
                                                                </button>
                                                            </>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <div className="mt-6 pt-4 border-t">
                        <Link 
                            to="/courses" 
                            className="block text-center text-sm font-semibold text-blue-600 hover:text-blue-800 transition"
                        >
                            Manage Semester Courses &rarr;
                        </Link>
                    </div>
                </div>

            </div>
        </div>
    );
};

export default Dashboard;