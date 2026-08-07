import { useState } from 'react';
import api from '../api/axios';

const Settings = () => {
    const [title, setTitle] = useState('');
    const [semesterNumber, setSemesterNumber] = useState('');
    const [startingDate, setStartingDate] = useState('');
    const [endingDate, setEndingDate] = useState('');
    const [message, setMessage] = useState(null);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);

    const handleCreateSemester = async (e) => {
        e.preventDefault();
        setMessage(null);
        setError(null);
        setLoading(true);

        try {
            // Matches your backend route and sends the title field along with the rest
            const response = await api.post('/semester/create', {
                title,
                semesterNumber: Number(semesterNumber),
                startingDate,
                endingDate
            });

            // ApiResponse sends data.message on success
            setMessage(response.data.message || 'Semester created successfully!');
            setTitle('');
            setSemesterNumber('');
            setStartingDate('');
            setEndingDate('');
        } catch (err) {
            // ApiError sends the message inside response.data.message
            const errorMsg = err.response?.data?.message || err.message || 'Failed to create semester.';
            setError(errorMsg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-xl mx-auto bg-white p-8 rounded-lg shadow-md mt-6">
            <h2 className="text-2xl font-bold mb-6 text-gray-800">Create New Semester</h2>

            {message && <div className="mb-4 p-3 bg-green-100 text-green-700 rounded-md text-sm">{message}</div>}
            {error && <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-md text-sm">{error}</div>}

            <form onSubmit={handleCreateSemester} className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-gray-700">Semester Title (e.g., Fall 2026)</label>
                    <input 
                        type="text" 
                        className="w-full mt-1 p-2 border rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Fall 2026"
                        required 
                    />
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700">Semester Number (1 to 8)</label>
                    <input 
                        type="number" 
                        min="1" 
                        max="8"
                        className="w-full mt-1 p-2 border rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                        value={semesterNumber}
                        onChange={(e) => setSemesterNumber(e.target.value)}
                        required 
                    />
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700">Starting Date</label>
                    <input 
                        type="date" 
                        className="w-full mt-1 p-2 border rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                        value={startingDate}
                        onChange={(e) => setStartingDate(e.target.value)}
                        required 
                    />
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700">Ending Date</label>
                    <input 
                        type="date" 
                        className="w-full mt-1 p-2 border rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                        value={endingDate}
                        onChange={(e) => setEndingDate(e.target.value)}
                        required 
                    />
                </div>

                <button 
                    type="submit" 
                    disabled={loading}
                    className="w-full bg-blue-600 text-white p-2 rounded-md hover:bg-blue-700 transition disabled:bg-blue-300 font-semibold"
                >
                    {loading ? 'Creating...' : 'Save Semester'}
                </button>
            </form>
        </div>
    );
};

export default Settings;