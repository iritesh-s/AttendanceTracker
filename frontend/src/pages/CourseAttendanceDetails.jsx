import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/axios';

const CourseAttendanceDetails = () => {
    const { semesterNumber, courseCode } = useParams();
    const navigate = useNavigate();

    const [stats, setStats] = useState(null);
    const [prediction, setPrediction] = useState(null);
    const [targetPercentage, setTargetPercentage] = useState(75); // Default to 75%
    
    const [loading, setLoading] = useState(true);
    const [predictionLoading, setPredictionLoading] = useState(false);
    const [error, setError] = useState(null);

    const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

    useEffect(() => {
        if (semesterNumber && courseCode) {
            fetchInitialData();
        }
    }, [semesterNumber, courseCode]);

    useEffect(() => {
        if (semesterNumber && courseCode && targetPercentage) {
            const delayDebounceFn = setTimeout(() => {
                fetchPrediction();
            }, 500); 
            return () => clearTimeout(delayDebounceFn);
        }
    }, [targetPercentage]);

    const fetchInitialData = async () => {
        setLoading(true);
        setError(null);
        try {
            const statsRes = await api.get(`/attendanceEngine/stats/${semesterNumber}/${courseCode}`);
            setStats(statsRes.data.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to fetch course stats.');
        } finally {
            setLoading(false);
        }
    };

    const fetchPrediction = async () => {
        setPredictionLoading(true);
        try {
            const predRes = await api.get(`/attendanceEngine/predict/${semesterNumber}/${courseCode}?target=${targetPercentage}`);
            setPrediction(predRes.data.data.prediction);
        } catch (err) {
            console.error(err);
        } finally {
            setPredictionLoading(false);
        }
    };

    const renderPredictionBox = () => {
        if (!prediction) return <p className="text-gray-500 py-4">Loading prediction...</p>;

        const { status, message, content } = prediction;

        const config = {
            ON_TRACK: { color: 'green', bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-800', label: 'On Track' },
            AT_RISK: { color: 'orange', bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-800', label: 'At Risk' },
            UNACHIEVABLE: { color: 'red', bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-800', label: 'Unachievable' },
            NO_DATA: { color: 'gray', bg: 'bg-gray-50', border: 'border-gray-200', text: 'text-gray-800', label: 'No Data' },
            ON_TARGET: { color: 'blue', bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-800', label: 'On Target' },
            BELOW_TARGET: { color: 'red', bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-800', label: 'Below Target' },
        };

        const theme = config[status] || config.NO_DATA;

        return (
            <div className={`mt-6 p-6 rounded-lg border shadow-sm ${theme.bg} ${theme.border}`}>
                <div className="flex items-center gap-3 mb-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase border bg-white ${theme.text} ${theme.border}`}>
                        {theme.label}
                    </span>
                    {predictionLoading && <span className="text-xs text-gray-500 animate-pulse">Recalculating...</span>}
                </div>

                <div className="text-lg text-gray-800">
                    {status === 'ON_TRACK' && (
                        <div className="grid md:grid-cols-2 gap-4">
                            <div className="bg-white p-4 rounded border">
                                <p className="text-sm text-gray-500 mb-1">Consecutive skips allowed</p>
                                <p className="text-2xl font-bold text-green-600">{content?.continousClassesToBunk}</p>
                            </div>
                            <div className="bg-white p-4 rounded border">
                                <p className="text-sm text-gray-500 mb-1">Total safe misses remaining</p>
                                <p className="text-2xl font-bold text-green-600">{content?.totalBunkClassesRemaining}</p>
                            </div>
                        </div>
                    )}

                    {status === 'AT_RISK' && (
                        <div className="grid md:grid-cols-2 gap-4">
                            <div className="bg-white p-4 rounded border">
                                <p className="text-sm text-gray-500 mb-1">Consecutive attendance required</p>
                                <p className="text-2xl font-bold text-orange-600">{content?.continousClassesToAttend}</p>
                            </div>
                            <div className="bg-white p-4 rounded border">
                                <p className="text-sm text-gray-500 mb-1">Total safe misses after recovery</p>
                                <p className="text-2xl font-bold text-orange-600">{content?.totalBunkClassesRemaining}</p>
                            </div>
                        </div>
                    )}

                    {status === 'UNACHIEVABLE' && (
                        <div className="bg-white p-4 rounded border">
                            <p className="font-medium text-red-600">{message}</p>
                        </div>
                    )}

                    {status === 'NO_DATA' && (
                        <div className="bg-white p-4 rounded border">
                            <p className="font-medium mb-2">{message}</p>
                            <p className="text-sm text-gray-600">Based on the schedule, you can miss a total of <strong>{content?.classesToBunk}</strong> classes to maintain this target.</p>
                        </div>
                    )}

                    {(status === 'ON_TARGET' || status === 'BELOW_TARGET') && (
                        <div className="bg-white p-4 rounded border">
                            <p className="font-medium">{message}</p>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    if (loading) return <div className="max-w-5xl mx-auto mt-10 text-center text-gray-500">Loading details...</div>;

    if (error) {
        return (
            <div className="max-w-5xl mx-auto mt-10">
                <button onClick={() => navigate(-1)} className="text-blue-600 hover:underline mb-4 block">&larr; Back</button>
                <div className="p-4 bg-red-100 text-red-700 rounded-md">{error}</div>
            </div>
        );
    }

    const { liveStats, visualizationData, percentage } = stats || {};

    return (
        <div className="max-w-5xl mx-auto mt-6 pb-12">
            <button onClick={() => navigate(-1)} className="text-sm text-blue-600 hover:underline mb-4 block">
                &larr; Back to Courses
            </button>
            
            <div className="mb-6">
                <h2 className="text-3xl font-bold text-gray-800">{courseCode}</h2>
                <p className="text-gray-500">Semester {semesterNumber} • Attendance Dashboard</p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                <div className="bg-white p-6 rounded-lg shadow-sm border">
                    <p className="text-sm text-gray-500 font-medium uppercase">Current %</p>
                    <p className={`text-3xl font-bold mt-2 ${percentage < targetPercentage ? 'text-red-600' : 'text-green-600'}`}>
                        {percentage}%
                    </p>
                </div>
                <div className="bg-white p-6 rounded-lg shadow-sm border">
                    <p className="text-sm text-gray-500 font-medium uppercase">Conducted</p>
                    <p className="text-3xl font-bold mt-2 text-gray-800">{liveStats?.conducted}</p>
                </div>
                <div className="bg-white p-6 rounded-lg shadow-sm border">
                    <p className="text-sm text-gray-500 font-medium uppercase">Present</p>
                    <p className="text-3xl font-bold mt-2 text-blue-600">{liveStats?.present}</p>
                </div>
                <div className="bg-white p-6 rounded-lg shadow-sm border">
                    <p className="text-sm text-gray-500 font-medium uppercase">Absent</p>
                    <p className="text-3xl font-bold mt-2 text-red-600">{liveStats?.absent}</p>
                </div>
            </div>

            <div className="bg-white border rounded-lg p-6 mb-8 shadow-sm">
                <div className="max-w-xl">
                    <h3 className="text-xl font-bold text-gray-800 mb-2">Target Predictor</h3>
                    <p className="text-gray-600 text-sm mb-6">Adjust your target to see how many classes you need to attend or can safely miss.</p>
                    
                    <div className="flex items-center gap-6">
                        <input 
                            type="range" 
                            min="50" 
                            max="95" 
                            value={targetPercentage} 
                            onChange={(e) => setTargetPercentage(Number(e.target.value))}
                            className="flex-1 accent-blue-600 cursor-pointer"
                        />
                        <div className="bg-blue-100 text-blue-800 font-bold text-xl px-4 py-2 rounded-md min-w-[80px] text-center">
                            {targetPercentage}%
                        </div>
                    </div>
                </div>

                {renderPredictionBox()}
            </div>

            <h3 className="text-xl font-bold text-gray-800 mb-4">Detailed Daily Breakdown</h3>
            <div className="bg-white rounded-lg shadow-sm border overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead className="bg-gray-50 text-gray-700 text-xs uppercase tracking-wider">
                        <tr>
                            <th className="p-4 border-b">Day</th>
                            <th className="p-4 border-b text-center">Expected</th>
                            <th className="p-4 border-b text-center">Absent</th>
                            <th className="p-4 border-b text-center">Cancelled</th>
                            <th className="p-4 border-b text-center">Extra (Present)</th>
                            <th className="p-4 border-b text-center">Extra (Absent)</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 text-sm">
                        {daysOfWeek.map((day) => {
                            const exp = visualizationData?.expected?.classesByDay[day] || 0;
                            const abs = visualizationData?.absent?.classesByDay[day] || 0;
                            const can = visualizationData?.cancelled?.classesByDay[day] || 0;
                            const extP = visualizationData?.extraAdded?.classesByDay[day] || 0;
                            const extA = visualizationData?.extraAbsent?.classesByDay[day] || 0;

                            return (
                                <tr key={day} className="hover:bg-gray-50">
                                    <td className="p-4 font-medium text-gray-900">{day}</td>
                                    <td className="p-4 text-center font-bold text-gray-600">{exp}</td>
                                    <td className="p-4 text-center text-red-500 font-medium">{abs > 0 ? abs : '-'}</td>
                                    <td className="p-4 text-center text-gray-400">{can > 0 ? can : '-'}</td>
                                    <td className="p-4 text-center text-green-500">{extP > 0 ? extP : '-'}</td>
                                    <td className="p-4 text-center text-orange-500">{extA > 0 ? extA : '-'}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                    <tfoot className="bg-gray-50 font-bold text-gray-700">
                        <tr>
                            <td className="p-4">Grand Total</td>
                            <td className="p-4 text-center">{visualizationData?.expected?.grandTotal || 0}</td>
                            <td className="p-4 text-center">{visualizationData?.absent?.grandTotal || 0}</td>
                            <td className="p-4 text-center">{visualizationData?.cancelled?.grandTotal || 0}</td>
                            <td className="p-4 text-center">{visualizationData?.extraAdded?.grandTotal || 0}</td>
                            <td className="p-4 text-center">{visualizationData?.extraAbsent?.grandTotal || 0}</td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </div>
    );
};

export default CourseAttendanceDetails;