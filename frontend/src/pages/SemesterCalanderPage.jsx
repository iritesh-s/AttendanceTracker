import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import SemesterCalandar from '../components/SemesterCalander';


export default function SemesterCalendarPage() {
  const [semester, setSemester] = useState(null);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch Semester and Courses from your backend
  useEffect(() => {
    const fetchSemesterData = async () => {
      try {
        setLoading(true);

        const semesterRes = await api.get('semester/getCurrentSem');
        
        if (semesterRes.data?.data) {
          setSemester(semesterRes.data.data.semester);
          setCourses(semesterRes.data.data.courses || []);
          console.log('Semester: ',semester);
          console.log('Courses: ', courses)
        }
      } catch (err) {
        console.error("Failed to fetch semester data:", err);
        setError(err.response?.data?.message || "Failed to load semester calendar.");
        console.log('error', err.response)
      } finally {
        setLoading(false);
      }
    };

    fetchSemesterData();
  }, []);

  if (loading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        <span className="ml-3 text-sm text-gray-600 font-medium">Loading semester calendar...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 max-w-lg mx-auto bg-red-50 border border-red-200 rounded-xl text-red-700 text-center">
        <p className="font-semibold">{error}</p>
        <button 
          onClick={() => window.location.reload()} 
          className="mt-3 px-4 py-1.5 bg-red-600 text-white text-xs rounded-lg hover:bg-red-700"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-8 bg-gray-50 min-h-screen">
      <SemesterCalandar semester={semester} courses={courses} />
    </div>
  );
}