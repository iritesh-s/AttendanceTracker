import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Calendar, Edit3, Save, CheckCircle, AlertCircle } from 'lucide-react';
import api from '../api/axios';

const initialFormState = {
  title: '',
  semesterNumber: '',
  startingDate: '',
  endingDate: '',
  holidays: [],
  exams: []
};

export default function Semesters() {
  const [mode, setMode] = useState('CREATE'); // 'CREATE' or 'EDIT'
  const [semesters, setSemesters] = useState([]);
  const [selectedSemesterNumber, setSelectedSemesterNumber] = useState('');
  
  const [formData, setFormData] = useState(initialFormState);
  
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (mode === 'EDIT') {
      fetchSemesters();
    }
  }, [mode]);

  const fetchSemesters = async () => {
    try {
      const response = await api.get('/semester/getAll'); 
      const fetchedSemesters = response.data.data.semesters || response.data.data || [];
      setSemesters(fetchedSemesters);
    } catch (err) {
      console.error("Failed to fetch semesters:", err);
      setError("Failed to load existing semesters.");
    }
  };

  const handleModeSwitch = (newMode) => {
    setMode(newMode);
    setMessage(null);
    setError(null);
    setSelectedSemesterNumber('');
    setFormData(initialFormState);
  };

  const handleSemesterSelect = (e) => {
    const semNumber = e.target.value;
    setSelectedSemesterNumber(semNumber);
    setMessage(null);
    setError(null);

    if (!semNumber) {
      setFormData(initialFormState);
      return;
    }

    // Find by semesterNumber instead of _id to match your backend params
    const selected = semesters.find(sem => sem.semesterNumber === Number(semNumber));
    if (selected) {
      setFormData({
        title: selected.title || '',
        semesterNumber: selected.semesterNumber || '',
        startingDate: selected.startingDate ? selected.startingDate.split('T')[0] : '',
        endingDate: selected.endingDate ? selected.endingDate.split('T')[0] : '',
        holidays: selected.holidays || [],
        exams: selected.exams ? selected.exams.map(exam => ({
                name: exam.name || '',
                startingDate: exam.startingDate || '',
                endingDate: exam.endingDate || ''
                })) : []
      });
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // --- Dynamic Array Handlers ---
  const addHoliday = () => setFormData(prev => ({ ...prev, holidays: [...prev.holidays, { name: '', date: '' }] }));
  const removeHoliday = (index) => setFormData(prev => ({ ...prev, holidays: prev.holidays.filter((_, i) => i !== index) }));
  const updateHoliday = (index, field, value) => {
    const newHolidays = [...formData.holidays];
    newHolidays[index][field] = value;
    setFormData(prev => ({ ...prev, holidays: newHolidays }));
  };

  const addExam = () => setFormData(prev => ({ ...prev, exams: [...prev.exams, { name: '', startingDate: '', endingDate: '' }] }));
  const removeExam = (index) => setFormData(prev => ({ ...prev, exams: prev.exams.filter((_, i) => i !== index) }));
  const updateExam = (index, field, value) => {
    const newExams = [...formData.exams];
    newExams[index][field] = value;
    setFormData(prev => ({ ...prev, exams: newExams }));
  };

  // --- Submit Handlers ---
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    setLoading(true);

    try {
      if (mode === 'CREATE') {
        // Create payload requires all data
        const payload = {
          ...formData,
          semesterNumber: Number(formData.semesterNumber)
        };
        const response = await api.post('/semester/create', payload);
        setMessage(response.data.message || 'Semester created successfully!');
        setFormData(initialFormState);
      } 
      else if (mode === 'EDIT') {
        if (!selectedSemesterNumber) {
          setError("Please select a semester to update.");
          setLoading(false);
          return;
        }

        // Edit payload EXACTLY matches what your backend destructures:
        // const { startingDate, endingDate, holidays, exams } = req.body;
        const payload = {
          startingDate: formData.startingDate,
          endingDate: formData.endingDate,
          holidays: formData.holidays,
          exams: formData.exams
        };

        console.log(payload);
        // Pass the semesterNumber as the URL parameter: req.params.semesterNumber
        const response = await api.put(`/semester/${selectedSemesterNumber}/calendar`, payload);
        setMessage(response.data.message || 'Semester calendar updated successfully!');
        fetchSemesters(); 
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message || `Failed to ${mode.toLowerCase()} semester.`;
      setError(errorMsg);
      console.log(error)
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-sm border border-gray-100 mt-6 overflow-hidden">
      
      <div className="flex border-b border-gray-200">
        <button onClick={() => handleModeSwitch('CREATE')} className={`flex-1 py-4 flex items-center justify-center gap-2 text-sm font-semibold transition-colors ${mode === 'CREATE' ? 'border-b-2 border-indigo-600 text-indigo-600 bg-indigo-50/50' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'}`}>
          <Calendar size={18} /> Create Semester
        </button>
        <button onClick={() => handleModeSwitch('EDIT')} className={`flex-1 py-4 flex items-center justify-center gap-2 text-sm font-semibold transition-colors ${mode === 'EDIT' ? 'border-b-2 border-indigo-600 text-indigo-600 bg-indigo-50/50' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'}`}>
          <Edit3 size={18} /> Edit Semester Calendar
        </button>
      </div>

      <div className="p-6 sm:p-8">
        
        {message && (
          <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3">
            <CheckCircle className="text-emerald-500 shrink-0 mt-0.5" size={18} />
            <p className="text-sm font-medium text-emerald-800">{message}</p>
          </div>
        )}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
            <AlertCircle className="text-red-500 shrink-0 mt-0.5" size={18} />
            <p className="text-sm font-medium text-red-800">{error}</p>
          </div>
        )}

        {mode === 'EDIT' && (
          <div className="mb-8 p-4 bg-gray-50 rounded-xl border border-gray-200">
            <label className="block text-sm font-bold text-gray-700 mb-2">Select Semester to Edit</label>
            <select 
              className="w-full p-2.5 rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={selectedSemesterNumber}
              onChange={handleSemesterSelect}
            >
              <option value="">-- Choose a Semester --</option>
              {semesters.map(sem => (
                <option key={sem._id} value={sem.semesterNumber}>
                  Semester {sem.semesterNumber} {sem.title ? `(${sem.title})` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {(mode === 'CREATE' || (mode === 'EDIT' && selectedSemesterNumber)) && (
          <form onSubmit={handleSubmit} className="space-y-8">
            
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4 pb-2 border-b border-gray-100">Basic Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Semester Title</label>
                  <input 
                    type="text" 
                    name="title" 
                    value={formData.title} 
                    onChange={handleInputChange} 
                    disabled={mode === 'EDIT'} 
                    placeholder="e.g., Fall 2026" 
                    className={`w-full p-2.5 rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 ${mode === 'EDIT' ? 'bg-gray-100 border-gray-200 text-gray-500 cursor-not-allowed' : 'border-gray-300'}`} 
                    required={mode === 'CREATE'} 
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Semester Number</label>
                  <input 
                    type="number" 
                    name="semesterNumber" 
                    value={formData.semesterNumber} 
                    onChange={handleInputChange} 
                    disabled={mode === 'EDIT'} 
                    min="1" max="8" 
                    className={`w-full p-2.5 rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 ${mode === 'EDIT' ? 'bg-gray-100 border-gray-200 text-gray-500 cursor-not-allowed' : 'border-gray-300'}`} 
                    required={mode === 'CREATE'} 
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Starting Date</label>
                  <input type="date" name="startingDate" value={formData.startingDate} onChange={handleInputChange} className="w-full p-2.5 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500" required />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Ending Date</label>
                  <input type="date" name="endingDate" value={formData.endingDate} onChange={handleInputChange} className="w-full p-2.5 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500" required />
                </div>
              </div>
            </div>

            {mode === 'EDIT' && (
              <>
                {/* Holidays Section */}
                <div>
                  <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-100">
                    <h3 className="text-lg font-bold text-gray-900">Holidays</h3>
                    <button type="button" onClick={addHoliday} className="text-sm flex items-center gap-1 text-indigo-600 hover:text-indigo-800 font-semibold bg-indigo-50 px-3 py-1.5 rounded-lg">
                      <Plus size={16} /> Add Holiday
                    </button>
                  </div>
                  
                  {formData.holidays.length === 0 ? (
                    <p className="text-sm text-gray-500 italic">No holidays added yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {formData.holidays.map((holiday, idx) => (
                        <div key={idx} className="flex flex-col sm:flex-row gap-3 p-3 bg-gray-50 rounded-xl border border-gray-200 items-start sm:items-center">
                          <input type="text" placeholder="Holiday Name (e.g., Diwali)" value={holiday.name} onChange={(e) => updateHoliday(idx, 'name', e.target.value)} className="flex-1 w-full p-2 text-sm rounded-md border border-gray-300 focus:ring-2 focus:ring-indigo-500 outline-none" required />
                          <input type="date" value={holiday.date ? holiday.date.split('T')[0] : ''} onChange={(e) => updateHoliday(idx, 'date', e.target.value)} className="flex-1 w-full p-2 text-sm rounded-md border border-gray-300 focus:ring-2 focus:ring-indigo-500 outline-none" required />
                          <button type="button" onClick={() => removeHoliday(idx)} className="p-2 text-red-500 hover:bg-red-100 rounded-lg transition-colors" title="Remove Holiday">
                            <Trash2 size={18} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Exams Section */}
                <div>
                  <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-100">
                    <h3 className="text-lg font-bold text-gray-900">Exam Periods</h3>
                    <button type="button" onClick={addExam} className="text-sm flex items-center gap-1 text-amber-600 hover:text-amber-800 font-semibold bg-amber-50 px-3 py-1.5 rounded-lg">
                      <Plus size={16} /> Add Exam
                    </button>
                  </div>

                  {formData.exams.length === 0 ? (
                    <p className="text-sm text-gray-500 italic">No exams added yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {formData.exams.map((exam, idx) => (
                        <div key={idx} className="flex flex-col gap-3 p-4 bg-amber-50/30 rounded-xl border border-amber-100">
                          <div className="flex justify-between items-center">
                            <input type="text" placeholder="Exam Title (e.g., Mid-Sems)" value={exam.name} onChange={(e) => updateExam(idx, 'name', e.target.value)} className="w-full max-w-[250px] p-2 text-sm rounded-md border border-gray-300 focus:ring-2 focus:ring-amber-500 outline-none" required />
                            <button type="button" onClick={() => removeExam(idx)} className="p-1.5 text-red-500 hover:bg-red-100 rounded-lg transition-colors">
                              <Trash2 size={18} />
                            </button>
                          </div>
                          <div className="flex flex-col sm:flex-row gap-3">
                            <div className="flex-1">
                              <label className="block text-xs font-semibold text-gray-600 mb-1">Start Date</label>
                              <input type="date" value={exam.startingDate ? exam.startingDate.split('T')[0] : ''} onChange={(e) => updateExam(idx, 'startingDate', e.target.value)} className="w-full p-2 text-sm rounded-md border border-gray-300 focus:ring-2 focus:ring-amber-500 outline-none" required />
                            </div>
                            <div className="flex-1">
                              <label className="block text-xs font-semibold text-gray-600 mb-1">End Date</label>
                              <input type="date" value={exam.endingDate ? exam.endingDate.split('T')[0] : ''} onChange={(e) => updateExam(idx, 'endingDate', e.target.value)} className="w-full p-2 text-sm rounded-md border border-gray-300 focus:ring-2 focus:ring-amber-500 outline-none" required />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            <div className="pt-4">
              <button 
                type="submit" 
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white p-3 rounded-xl hover:bg-indigo-700 transition-colors disabled:bg-indigo-300 font-bold shadow-sm"
              >
                <Save size={20} />
                {loading ? 'Saving Data...' : (mode === 'CREATE' ? 'Create Semester' : 'Save Calendar Updates')}
              </button>
            </div>
            
          </form>
        )}
      </div>
    </div>
  );
}