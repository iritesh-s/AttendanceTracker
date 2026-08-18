import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom'; // Import useNavigate for routing
import api from '../api/axios';

const Courses = () => {
    const navigate = useNavigate(); // Initialize navigation

    const [semesters, setSemesters] = useState([]);
    const [selectedSemester, setSelectedSemester] = useState(null);
    const [courses, setCourses] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    // Form states for adding a course
    const [showModal, setShowModal] = useState(false);
    const [courseCode, setCourseCode] = useState('');
    const [courseName, setCourseName] = useState('');
    const [faculty, setFaculty] = useState('');
    const [credits, setCredits] = useState('');

    const [scheduleList, setScheduleList] = useState([]);
    const [day, setDay] = useState('Monday');
    const [slot, setSlot] = useState('');

    // State for delete confirmation
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [courseToDelete, setCourseToDelete] = useState(null);

    useEffect(() => {
        fetchSemesters();
    }, []);

    useEffect(() => {
        if (selectedSemester) {
            fetchCoursesForSemester(selectedSemester._id);
        }
    }, [selectedSemester]);

    const fetchSemesters = async () => {
        try {
            const response = await api.get('/semester/getAll');
            const semestersArray = response.data.data?.semesters || response.data.data || [];
            setSemesters(semestersArray.slice(0, 8));
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load semesters');
        }
    };

    const fetchCoursesForSemester = async (semId) => {
        try {
            const response = await api.get(`/course/getCourses/${semId}`);
            setCourses(response.data.data.courses || []);
        } catch (err) {
            console.error('Failed to fetch courses', err);
        }
    };

    const handleAddSlot = (e) => {
        e.preventDefault();
        if (!slot) return;
        setScheduleList([...scheduleList, { day, slot }]);
        setSlot('');
    };

    const handleRemoveSlot = (index) => {
        setScheduleList(scheduleList.filter((_, i) => i !== index));
    };

    const handleCreateCourse = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            await api.post('/course/create', {
                courseCode,
                courseName,
                faculty,
                credits: Number(credits),
                semesterNumber: selectedSemester.semesterNumber,
                schedule: scheduleList
            });

            fetchCoursesForSemester(selectedSemester._id);
            resetForm();
            setShowModal(false);

        } catch (err) {
            console.log(err.response);
            setError(err.response?.data?.message || 'Failed to create course');
        } finally {
            setLoading(false);
        }
    };

    const resetForm = () => {
        setCourseCode('');
        setCourseName('');
        setFaculty('');
        setCredits('');
        setScheduleList([]);
        setSlot('');
        setError(null);
    };

    // Trigger delete confirmation
    const confirmDelete = (course) => {
        setCourseToDelete(course);
        setShowDeleteModal(true);
    };

    // Execute the deletion API call
    const executeDelete = async () => {
        if (!courseToDelete) return;
        setLoading(true);
        setError(null);
        
        try {
            // Adjust this route to match your backend delete endpoint
            const response = await api.delete(`/course/delete/${courseToDelete._id}`); 
            
            // Refresh courses
            fetchCoursesForSemester(selectedSemester._id);
            
            // Close modal
            setShowDeleteModal(false);
            setCourseToDelete(null);
        } catch (err) {
            console.log(err.response.data);
            setError(err.response?.data?.message || 'Failed to delete course');
        } finally {
            setLoading(false);
        }
    };

    // Navigate to individual course details
    const goToCourseDetails = (courseCode) => {
        // Adjust the route path based on your react-router setup
        navigate(`/courses/${selectedSemester.semesterNumber}/${courseCode}/attendance`); 
    };

    if (!selectedSemester) {
        return (
            <div className="max-w-6xl mx-auto mt-6">
                <h2 className="text-2xl font-bold mb-2 text-gray-800">Select a Semester</h2>
                <p className="text-gray-600 mb-6">Choose a semester block to manage its courses (Maximum 8 semesters).</p>

                {error && <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-md text-sm">{error}</div>}

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
                    {semesters.map((sem) => (
                        <div 
                            key={sem._id}
                            onClick={() => setSelectedSemester(sem)}
                            className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 hover:border-blue-500 hover:shadow-md transition cursor-pointer flex flex-col justify-between h-40"
                        >
                            <div>
                                <span className="text-xs font-semibold uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-1 rounded">
                                    Semester {sem.semesterNumber}
                                </span>
                                <h3 className="text-xl font-bold text-gray-800 mt-2 truncate">{sem.title}</h3>
                            </div>
                            <div className="text-xs text-gray-500">
                                Click to view courses &rarr;
                            </div>
                        </div>
                    ))}
                    {semesters.length === 0 && (
                        <p className="text-gray-500 col-span-full">No semesters found. Create one in Settings first!</p>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-5xl mx-auto mt-6">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <button 
                        onClick={() => {setSelectedSemester(null); setError(null)}}
                        className="text-sm text-blue-600 hover:underline mb-1 block"
                    >
                        &larr; Back to Semesters
                    </button>
                    <h2 className="text-2xl font-bold text-gray-800">
                        {selectedSemester.title}
                    </h2>
                </div>
                <button 
                    onClick={() => setShowModal(true)}
                    className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 font-semibold shadow-sm transition"
                >
                    + Add Course
                </button>
            </div>

            {error && <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-md text-sm">{error}</div>}

            {/* Courses Table / List */}
            <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
                <table className="w-full text-left border-collapse">
                    <thead className="bg-gray-50 text-gray-700 text-xs uppercase tracking-wider">
                        <tr>
                            <th className="p-4 border-b">Code</th>
                            <th className="p-4 border-b">Course Name</th>
                            <th className="p-4 border-b">Faculty</th>
                            <th className="p-4 border-b">Credits</th>
                            <th className="p-4 border-b">Schedule</th>
                            <th className="p-4 border-b text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 text-sm">
                        {courses.map((course) => (
                            <tr key={course._id} className="hover:bg-gray-50">
                                <td className="p-4 font-mono font-medium text-blue-600">{course.courseCode}</td>
                                <td className="p-4 font-medium text-gray-900">{course.courseName}</td>
                                <td className="p-4 text-gray-600">{course.faculty || 'N/A'}</td>
                                <td className="p-4 text-gray-600">{course.credits}</td>
                                <td className="p-4 text-gray-500">
                                    {Array.isArray(course.schedule) 
                                        ? course.schedule.map(s => `${s.day} (${s.slot})`).join(', ') 
                                        : (course.schedule || 'Not scheduled')}
                                </td>
                                <td className="p-4 text-right space-x-3">
                                    <button 
                                        onClick={() => goToCourseDetails(course.courseCode)}
                                        className="text-blue-600 hover:text-blue-800 font-medium"
                                    >
                                        View Details
                                    </button>
                                    <button 
                                        onClick={() => confirmDelete(course)}
                                        className="text-red-600 hover:text-red-800 font-medium"
                                    >
                                        Delete
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {courses.length === 0 && (
                    <div className="p-8 text-center text-gray-500">
                        No courses added for this semester yet. Click &quot;Add Course&quot; to get started.
                    </div>
                )}
            </div>

            {/* Delete Confirmation Modal */}
            {showDeleteModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-lg max-w-sm w-full p-6 shadow-xl">
                        <h3 className="text-xl font-bold mb-3 text-gray-800">Delete Course</h3>
                        <p className="text-gray-600 mb-6 text-sm">
                            Are you sure you want to delete <strong>{courseToDelete?.courseCode}</strong>? This will permanently remove the course and its related data.
                        </p>
                        <div className="flex justify-end gap-3">
                            <button 
                                onClick={() => { setShowDeleteModal(false); setCourseToDelete(null); }}
                                className="px-4 py-2 border rounded-md text-gray-600 hover:bg-gray-100 font-semibold text-sm"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={executeDelete}
                                disabled={loading}
                                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 font-semibold text-sm disabled:bg-red-300"
                            >
                                {loading ? 'Deleting...' : 'Confirm Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Course Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-lg max-w-lg w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
                        <h3 className="text-xl font-bold mb-4 text-gray-800">Add Course to Semester {selectedSemester.semesterNumber}</h3>
                        <form onSubmit={handleCreateCourse} className="space-y-4">
                            {/* ... [Your existing add course form inputs remain exactly the same] ... */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Course Code</label>
                                <input 
                                    type="text" 
                                    className="w-full mt-1 p-2 border rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                                    value={courseCode}
                                    onChange={(e) => setCourseCode(e.target.value)}
                                    placeholder="CS101"
                                    required 
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700">Course Name</label>
                                <input 
                                    type="text" 
                                    className="w-full mt-1 p-2 border rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                                    value={courseName}
                                    onChange={(e) => setCourseName(e.target.value)}
                                    placeholder="Data Structures"
                                    required 
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Faculty</label>
                                    <input 
                                        type="text" 
                                        className="w-full mt-1 p-2 border rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                                        value={faculty}
                                        onChange={(e) => setFaculty(e.target.value)}
                                        placeholder="Dr. Smith"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Credits</label>
                                    <input 
                                        type="number" 
                                        min="1"
                                        max="10"
                                        className="w-full mt-1 p-2 border rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                                        value={credits}
                                        onChange={(e) => setCredits(e.target.value)}
                                        required 
                                    />
                                </div>
                            </div>

                            <div className="border-t pt-4 mt-4">
                                <label className="block text-sm font-medium text-gray-700 mb-2">Class Schedule Slots</label>
                                
                                <div className="flex gap-2 mb-3">
                                    <select 
                                        className="p-2 border rounded-md text-sm bg-white"
                                        value={day}
                                        onChange={(e) => setDay(e.target.value)}
                                    >
                                        {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(d => (
                                            <option key={d} value={d}>{d}</option>
                                        ))}
                                    </select>

                                    <input 
                                        type="text" 
                                        className="flex-1 p-2 border rounded-md text-sm"
                                        placeholder="Slot (e.g. I, II, LAB)"
                                        value={slot}
                                        onChange={(e) => setSlot(e.target.value)}
                                    />

                                    <button 
                                        type="button"
                                        onClick={handleAddSlot}
                                        className="bg-gray-800 text-white px-3 py-2 rounded-md text-sm hover:bg-gray-700"
                                    >
                                        + Add Slot
                                    </button>
                                </div>

                                <div className="flex flex-wrap gap-2 mb-2">
                                    {scheduleList.map((item, index) => (
                                        <span key={index} className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 px-3 py-1 rounded-full text-xs font-medium border border-blue-200">
                                            {item.day}: {item.slot}
                                            <button 
                                                type="button" 
                                                onClick={() => handleRemoveSlot(index)}
                                                className="text-red-500 hover:text-red-700 ml-1 font-bold"
                                            >
                                                &times;
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 mt-6 pt-4 border-t">
                                <button 
                                    type="button"
                                    onClick={() => { setShowModal(false); resetForm(); }}
                                    className="px-4 py-2 border rounded-md text-gray-600 hover:bg-gray-100 font-semibold"
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="submit" 
                                    disabled={loading}
                                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 font-semibold disabled:bg-blue-300"
                                >
                                    {loading ? 'Saving...' : 'Save Course'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Courses;