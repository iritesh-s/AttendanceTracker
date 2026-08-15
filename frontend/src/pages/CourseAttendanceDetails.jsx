import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/axios'; // Adjust path if needed

const CourseAttendanceDetails = () => {
    const { semesterNumber, courseCode } = useParams();
    const navigate = useNavigate();

    const [stats, setStats] = useState(null);
    const [prediction, setPrediction] = useState(null);
    const [targetPercentage, setTargetPercentage] = useState(80);
    
    const [loading, setLoading] = useState(true);
    const [predictionLoading, setPredictionLoading] = useState(false);
    const [error, setError] = useState(null);

    const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

    useEffect(() => {
        if (semesterNumber && courseCode) {
            fetchInitialData();
        }
    }, [semesterNumber, courseCode]);

    // Fetch prediction whenever target changes
    useEffect(() => {
        if (semesterNumber && courseCode && targetPercentage) {
            const delayDebounceFn = setTimeout(() => {
                fetchPrediction();
            }, 500); // debounce to avoid spamming the API on slider/input change
            return () => clearTimeout(delayDebounceFn);
        }
    }, [targetPercentage]);

    const fetchInitialData = async () => {
        setLoading(true);
        setError(null);
        try {
            // Fetch stats
            const statsRes = await api.get(`/attendanceEngine/stats/${semesterNumber}/${courseCode}`);
            setStats(statsRes.data.data);
            
            // Prediction will be fetched by the debounce useEffect above
        } catch (err) {
            console.error(err);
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
            console.log(predRes.data)
        } catch (err) {
            console.error(err);
            // Non-blocking error for prediction
        } finally {
            setPredictionLoading(false);
        }
    };

    if (loading) {
        return <div className="max-w-5xl mx-auto mt-10 text-center text-gray-500">Loading details...</div>;
    }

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
            <button 
                onClick={() => navigate(-1)}
                className="text-sm text-blue-600 hover:underline mb-4 block"
            >
                &larr; Back to Courses
            </button>
            
            <div className="flex justify-between items-end mb-6">
                <div>
                    <h2 className="text-3xl font-bold text-gray-800">{courseCode}</h2>
                    <p className="text-gray-500">Semester {semesterNumber} • Attendance Dashboard</p>
                </div>
            </div>

            {/* Overview Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                <div className="bg-white p-6 rounded-lg shadow-sm border">
                    <p className="text-sm text-gray-500 font-medium uppercase">Current %</p>
                    <p className={`text-3xl font-bold mt-2 ${percentage < 75 ? 'text-red-600' : 'text-green-600'}`}>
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

            {/* Prediction Engine Box */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-8 shadow-sm">
                <div className="flex flex-col md:flex-row gap-6 justify-between items-start md:items-center">
                    <div className="flex-1">
                        <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                            Prediction Engine 
                            {predictionLoading && <span className="text-xs font-normal text-blue-500 animate-pulse">Calculating...</span>}
                        </h3>
                        <p className="text-gray-600 text-sm mt-1">Adjust your target percentage to see how many classes you can miss or need to attend.</p>
                        
                        <div className="mt-4 flex items-center gap-4">
                            <input 
                                type="range" 
                                min="50" max="100" 
                                value={targetPercentage} 
                                onChange={(e) => setTargetPercentage(Number(e.target.value))}
                                className="w-full max-w-xs accent-blue-600"
                            />
                            <span className="font-bold text-lg text-blue-800">{targetPercentage}% Target</span>
                        </div>
                    </div>

                    <div className="bg-white p-5 rounded-md border shadow-sm w-full md:w-1/3 text-center">
                        {prediction ? (
                            <>
                                <div className={`inline-block px-3 py-1 rounded-full text-xs font-bold mb-2 uppercase
                                    ${prediction.status === 'ON_TRACK' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}
                                `}>
                                    {prediction.status.replace('_', ' ')}
                                </div>
                                <div className="text-gray-700 text-sm mt-2">
                                    {prediction.status === 'ON_TRACK' ? (
                                        <>
                                            You can safely bunk <strong>{prediction.content?.continousClassesToBunk}</strong> consecutive classes. <br/>
                                            Total remaining margin: <strong>{prediction.content?.totalBunkClassesRemaining}</strong> classes.
                                        </>
                                    ) : (
                                        <>
                                            {/* Assuming your backend sends 'classesNeeded' or similar when not on track */}
                                            You need to attend more classes to reach your target.
                                            {prediction.content?.classesNeeded && <span> <br/>Classes needed: <strong>{prediction.content.classesNeeded}</strong></span>}
                                        </>
                                    )}
                                </div>
                            </>
                        ) : (
                            <p className="text-sm text-gray-500">Loading prediction...</p>
                        )}
                    </div>
                </div>
            </div>

            {/* Daily Breakdown Table */}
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

                            // Skip rendering days with zero activity entirely if you want a cleaner look, 
                            // but rendering all days is usually better for schedules.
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