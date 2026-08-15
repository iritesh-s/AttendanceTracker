import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  X,
  Plus,
  CheckCircle,
  XCircle,
  AlertCircle
} from 'lucide-react';
import api from '../api/axios';

const ALL_SLOTS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'LAB', 'SEMINAR'];

const fetchScheduleForDate = async (dateStr) => {
  const response = await api.get(`attendanceEngine/schedule/${dateStr}`);
  return response.data.data.classes;
}

// Helper to map backend states to standard UI dropdown values
const mapBackendStatusToDropdown = (backendStatus) => {
  if (backendStatus === 'Extra_Class_Added') return 'Present';
  if (backendStatus === 'Extra_Class_Absent') return 'Student_Absent';
  if (backendStatus === 'Extra_Class_Cancelled') return 'Class_Cancelled';
  if (backendStatus === 'Not_Marked') return 'Present';
  return backendStatus; // Returns 'Present', 'Student_Absent', or 'Class_Cancelled' for normal classes
};

// Mock Data structure
const MOCK_SEMESTER = {
  _id: "sem123",
  semesterNumber: 4,
  startingDate: "2026-02-01T00:00:00.000Z",
  endingDate: "2026-05-31T00:00:00.000Z",
  holidays: [
    { date: "2026-03-25", name: "Holi" },
    { date: "2026-04-14", name: "Ambedkar Jayanti" }
  ],
  exams: [
    { startingDate: "2026-03-15", endingDate: "2026-03-20", title: "Mid-Sem Exams" }
  ]
};

export default function SemesterCalandar({ semester = MOCK_SEMESTER }) {
  const semStart = new Date(semester.startingDate);
  const semEnd = new Date(semester.endingDate);

  const [currentMonth, setCurrentMonth] = useState(new Date(semStart.getFullYear(), semStart.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(null);
  const [daySchedule, setDaySchedule] = useState([]);
  
  const [pendingChanges, setPendingChanges] = useState({});
  const [showExtraClassForm, setShowExtraClassForm] = useState(false);
  const [extraClassData, setExtraClassData] = useState({ courseCode: '', slot: '', status: 'Present' });
  const [modalError, setModalError] = useState('');

  // Generate calendar matrix...
  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);
    const days = [];
    const startDayOfWeek = firstDayOfMonth.getDay();

    for (let i = 0; i < startDayOfWeek; i++) {
      days.push({ isPadding: true, date: null });
    }

    for (let day = 1; day <= lastDayOfMonth.getDate(); day++) {
      const date = new Date(year, month, day);
      date.setHours(0, 0, 0, 0);

      const yyyy = year;
      const mm = String(month + 1).padStart(2, '0');
      const dd = String(day).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;

      const isWeekend = date.getDay() === 0 || date.getDay() === 6;
      const isOutOfSem = date < new Date(semStart.setHours(0, 0, 0, 0)) || date > new Date(semEnd.setHours(0, 0, 0, 0));
      
      // Separate explicit holidays from generic weekends
      const isExplicitHoliday = semester.holidays.some(h => {
        const hDate = new Date(h.date).toISOString().split('T')[0];
        return hDate === dateStr;
      });
      
      const isExam = semester.exams.some(e => {
        const eStart = new Date(e.startingDate).toISOString().split('T')[0];
        const eEnd = new Date(e.endingDate).toISOString().split('T')[0];
        return dateStr >= eStart && dateStr <= eEnd;
      });

      // Updated Logic Priority
      let category = 'class';
      if (isOutOfSem) {
        category = 'disabled';
      } else if (date.getDay() === 0 || isExplicitHoliday) {
        // Priority 1: Sundays and Explicit Holidays always win
        category = 'holiday';
      } else if (isExam) {
        // Priority 2: Exams win over remaining days (Saturdays/Weekdays)
        category = 'exam';
      } else if (isWeekend) {
        // Priority 3: If it's a Saturday and NOT an exam, mark it as a holiday
        category = 'holiday';
      }

      days.push({
        isPadding: false,
        date,
        dateStr,
        dayNumber: day,
        category,
        isToday: new Date().toISOString().split('T')[0] === dateStr
      });
    }
    return days;
  }, [currentMonth, semester]);

  const handlePrevMonth = () => setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  const handleNextMonth = () => setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));

  const handleDayClick = async (dayObj) => {
    if (dayObj.category === 'disabled') return;
    setSelectedDate(dayObj);
    setPendingChanges({});
    setModalError('');
    try {
      const response = await fetchScheduleForDate(dayObj.dateStr);
      setDaySchedule(response);
    } catch (e) {
      console.error("Failed to fetch schedule", e);
      setModalError("Failed to fetch schedule for this date.");
    }
  };

  const getCategoryStyles = (category) => {
    switch (category) {
      case 'exam': return 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200';
      case 'holiday': return 'bg-pink-100 text-pink-900 border-pink-300 hover:bg-pink-200';
      case 'class': return 'bg-emerald-100 text-emerald-900 border-emerald-300 hover:bg-emerald-200';
      default: return 'bg-gray-50 text-gray-400 border-gray-100 cursor-not-allowed opacity-50';
    }
  };

  const addExtraClass = async (extraClassData, selectedDateObj) => {
    try {
      const dateStr = selectedDateObj?.dateStr;
      const semesterRes = await api.get(`/semester/getSem/${dateStr}`);
      const semNum = semesterRes?.data?.data?.semester?.semesterNumber;

      if (!semNum) return { success: false, message: 'No active semester found' };

      // Map UI state to backend Extra Class state
      let formattedStatus = extraClassData.status;
      if (formattedStatus === 'Present') formattedStatus = 'Extra_Class_Added';
      if (formattedStatus === 'Student_Absent') formattedStatus = 'Extra_Class_Absent';
      if (formattedStatus === 'Class_Cancelled') formattedStatus = 'Extra_Class_Cancelled';

      const response = await api.post('/attendanceLog/create', {
        courseCode: extraClassData.courseCode,
        slot: extraClassData.slot,
        type: formattedStatus,
        date: dateStr,
        semesterNumber: semNum
      });

      return { success: true, data: response.data, finalStatus: formattedStatus };
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Failed to save class.' };
    }
  };

  const confirmStatusChange = async (idx, item, newStatus) => {
    setModalError(''); 
    try {
      
      if (item.isExtra && newStatus === 'Class_Cancelled') {
        if (item.logId) {
          await api.delete(`/attendanceLog/delete/${item.logId}`);
        }
        
        // Remove the extra class from the UI completely
        const updatedSchedule = [...daySchedule];
        updatedSchedule.splice(idx, 1);
        setDaySchedule(updatedSchedule);

        const updatedPending = { ...pendingChanges };
        delete updatedPending[idx];
        setPendingChanges(updatedPending);
        
        return; // Exit early, we are done here
      }
      const dateStr = selectedDate.dateStr;
      
      const semesterRes = await api.get(`/semester/getSem/${dateStr}`);
      const semNum = semesterRes?.data?.data?.semester?.semesterNumber;
      if (!semNum) {
        setModalError('No active semester found for date: ' + dateStr);
        return;
      }

      let apiResponse;
      let resultingLogId = item.logId;
      let finalBackendStatus = newStatus; 
      
      if (item.isExtra) {
        // Translate standard UI dropdown values to backend extra class values
        let type = 'Extra_Class_Added';
        if (newStatus === 'Student_Absent') type = 'Extra_Class_Absent';
        if (newStatus === 'Class_Cancelled') type = 'Extra_Class_Cancelled';
        
        apiResponse = await api.post(`/attendanceLog/create`, {
          courseCode: item.courseCode, date: dateStr, slot: item.slot, type, semesterNumber: semNum
        });
        resultingLogId = apiResponse.data.data._id || apiResponse.data.data.logId;
        finalBackendStatus = type; // Save the exact backend state to local UI state
      } 
      else {
        if (newStatus === 'Present') {
          if (item.logId) {
            await api.delete(`/attendanceLog/${item.logId}`);
            resultingLogId = null; 
          }
        } else {
          apiResponse = await api.post(`/attendanceLog/create`, {
            courseCode: item.courseCode, date: dateStr, slot: item.slot, type: newStatus, semesterNumber: semNum
          });
          resultingLogId = apiResponse.data.data._id || apiResponse.data.data.logId || item.logId;
        }
      }

      const updatedSchedule = [...daySchedule];
      updatedSchedule[idx] = { 
        ...updatedSchedule[idx], 
        status: finalBackendStatus, // Update with the true backend status
        logId: resultingLogId 
      };
      setDaySchedule(updatedSchedule);

      const updatedPending = { ...pendingChanges };
      delete updatedPending[idx];
      setPendingChanges(updatedPending);

    } catch (error) {
      console.error('Error updating status:', error);
      setModalError(`Failed to update: ${error.response?.data?.message || error.message}`);
    }
  };

  const occupiedSlots = new Set((daySchedule || []).map(item => item.slot?.trim().toLowerCase()));
  const availableSlots = ALL_SLOTS.filter(slot => !occupiedSlots.has(slot.trim().toLowerCase()));

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 bg-white rounded-2xl shadow-sm border border-gray-100">
      
      {/* 1. Header & Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Semester Calendar</h2>
          <p className="text-sm text-gray-500">
            {new Date(semester.startingDate).toLocaleDateString()} — {new Date(semester.endingDate).toLocaleDateString()}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button onClick={handlePrevMonth} className="p-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50">←</button>
          <span className="font-semibold text-gray-800 text-base min-w-[140px] text-center">
            {currentMonth.toLocaleString('default', { month: 'long', year: 'numeric' })}
          </span>
          <button onClick={handleNextMonth} className="p-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50">→</button>
        </div>
      </div>

      {/* 2. Legend */}
      <div className="flex flex-wrap items-center gap-4 mb-6 text-xs font-medium">
        <div className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded-full bg-emerald-400 border border-emerald-500"></span>
          <span className="text-gray-600">Normal Class Day</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded-full bg-pink-400 border border-pink-500"></span>
          <span className="text-gray-600">Holidays & Weekends</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded-full bg-amber-400 border border-amber-500"></span>
          <span className="text-gray-600">Exams</span>
        </div>
      </div>

      {/* 3. Calendar Grid */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => (
          <div key={d} className={`text-center py-2 text-xs font-semibold ${i === 0 || i === 6 ? 'text-pink-600' : 'text-gray-500'}`}>{d}</div>
        ))}
        {calendarDays.map((dayObj, index) => {
          if (dayObj.isPadding) return <div key={`pad-${index}`} className="aspect-square rounded-xl bg-gray-50/50" />;
          return (
            <button
              key={dayObj.dateStr}
              onClick={() => handleDayClick(dayObj)}
              className={`aspect-square p-1.5 rounded-xl border transition-all duration-150 flex flex-col justify-between ${getCategoryStyles(dayObj.category)} ${dayObj.isToday ? 'ring-2 ring-indigo-600 ring-offset-2' : ''}`}
            >
              <span className={`text-xs font-bold ${dayObj.isToday ? 'text-indigo-600 font-black' : ''}`}>{dayObj.dayNumber}</span>
              {dayObj.category !== 'disabled' && (
                <div className="self-end">
                  <span className={`block w-1.5 h-1.5 rounded-full ${dayObj.category === 'exam' ? 'bg-amber-500' : dayObj.category === 'holiday' ? 'bg-pink-500' : 'bg-emerald-500'}`} />
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* 4. Modal */}
      {selectedDate && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl border border-gray-100 overflow-hidden flex flex-col max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="p-5 bg-gray-50 border-b border-gray-100 flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-bold text-gray-900 text-lg">
                  {selectedDate.date.toLocaleDateString('default', { weekday: 'long', month: 'short', day: 'numeric' })}
                </h3>
                <span className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${selectedDate.category === 'exam' ? 'bg-amber-100 text-amber-800' : selectedDate.category === 'holiday' ? 'bg-pink-100 text-pink-800' : 'bg-emerald-100 text-emerald-800'}`}>
                  {selectedDate.category === 'holiday' ? 'Holiday / Weekend' : `${selectedDate.category} Day`}
                </span>
              </div>
              <button
                onClick={() => { 
                  setSelectedDate(null); 
                  setShowExtraClassForm(false); 
                  setPendingChanges({}); 
                  setModalError('');
                }}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-200"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-5 space-y-4 overflow-y-auto">
              
              {/* Error Slot */}
              {modalError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2">
                  <AlertCircle className="text-red-500 shrink-0 mt-0.5" size={16} />
                  <p className="text-xs font-semibold text-red-600 flex-1">{modalError}</p>
                  <button 
                    onClick={() => setModalError('')} 
                    className="text-red-400 hover:text-red-700 p-0.5 rounded-md hover:bg-red-100 transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* Schedule List */}
              {daySchedule.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-6">No scheduled classes logged for this day.</p>
              ) : (
                <div className="space-y-3">
                  {daySchedule.map((item, idx) => {
                    
                    // Decode the backend status so the UI knows which option to display
                    const originalDropdownValue = mapBackendStatusToDropdown(item.status);
                    const currentDisplayStatus = pendingChanges[idx] !== undefined 
                      ? pendingChanges[idx] 
                      : originalDropdownValue;
                    
                    const isChanged = pendingChanges[idx] !== undefined;

                    return (
                      <div key={idx} className={`p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-3 ${isChanged ? 'border-amber-200 bg-amber-50/30' : 'border-gray-100 bg-gray-50/50'}`}>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-gray-900 text-sm">{item.courseCode}</span>
                            {item.isExtra && (
                              <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] font-semibold">Extra Class</span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500">{item.courseName} • {item.slot}</p>
                        </div>

                        <div className="flex items-center gap-2">
                          {isChanged && (
                            <div className="flex items-center gap-1">
                              <button 
                                onClick={() => confirmStatusChange(idx, item, pendingChanges[idx])}
                                className="p-1.5 rounded-md text-emerald-600 hover:bg-emerald-100 transition-colors"
                                title="Save changes"
                              >
                                <CheckCircle size={18} />
                              </button>
                              <button 
                                onClick={() => {
                                  const updated = { ...pendingChanges };
                                  delete updated[idx];
                                  setPendingChanges(updated);
                                  setModalError('');
                                }}
                                className="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                                title="Cancel"
                              >
                                <XCircle size={18} />
                              </button>
                            </div>
                          )}

                          <select
                            value={currentDisplayStatus}
                            onChange={(e) => {
                              const newValue = e.target.value;
                              if (newValue === originalDropdownValue) {
                                const updated = { ...pendingChanges };
                                delete updated[idx];
                                setPendingChanges(updated);
                              } else {
                                setPendingChanges(prev => ({ ...prev, [idx]: newValue }));
                              }
                            }}
                            className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 ${isChanged ? 'border-amber-300 text-amber-800' : 'border-gray-200 text-gray-800'}`}
                          >
                            <option value="Present">Present</option>
                            <option value="Student_Absent">Absent</option>
                            <option value="Class_Cancelled">Cancelled</option>
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Add Extra Class Form */}
              {!showExtraClassForm ? (
                <button
                  onClick={() => {
                    setExtraClassData({ courseCode: '', slot: availableSlots[0] || '', status: 'Present' });
                    setShowExtraClassForm(true);
                    setModalError('');
                  }}
                  className="w-full py-2.5 border-2 border-dashed border-gray-200 rounded-xl text-xs font-semibold text-gray-600 hover:border-indigo-400 hover:text-indigo-600 transition-colors flex items-center justify-center gap-1.5"
                >
                  <Plus size={16} /> Add Extra Class
                </button>
              ) : (
                <div className="p-4 rounded-xl border border-indigo-100 bg-indigo-50/30 space-y-3">
                  <h4 className="text-xs font-bold text-indigo-900">Log Extra Class</h4>
                  {availableSlots.length === 0 ? (
                    <p className="text-xs text-amber-600 font-medium">All slots for this date are already occupied!</p>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <input 
                          type="text" 
                          placeholder="Course Code" 
                          value={extraClassData.courseCode}
                          onChange={e => setExtraClassData({ ...extraClassData, courseCode: e.target.value })}
                          className="text-xs p-2 rounded-lg border border-gray-200 bg-white focus:outline-none"
                        />
                        <select
                          value={extraClassData.slot}
                          onChange={e => setExtraClassData({ ...extraClassData, slot: e.target.value })}
                          className="text-xs p-2 rounded-lg border border-gray-200 bg-white focus:outline-none"
                        >
                          <option value="" disabled>Select Slot</option>
                          {availableSlots.map(slot => <option key={slot} value={slot}>{slot}</option>)}
                        </select>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <select
                          value={extraClassData.status}
                          onChange={e => setExtraClassData({ ...extraClassData, status: e.target.value })}
                          className="text-xs p-2 rounded-lg border border-gray-200 bg-white focus:outline-none"
                        >
                          <option value="Present">Present</option>
                          <option value="Student_Absent">Absent</option>
                          <option value="Class_Cancelled">Cancelled</option>
                        </select>

                        <div className="flex gap-2">
                          <button 
                            onClick={() => {
                              setShowExtraClassForm(false);
                              setModalError('');
                            }}
                            className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-100"
                          >
                            Cancel
                          </button>
                          <button 
                            onClick={async () => {
                              setModalError('');
                              const selectedSlot = extraClassData.slot || availableSlots[0];
                              
                              if (!extraClassData.courseCode || !selectedSlot) {
                                setModalError('Please fill out Course Code and Slot.');
                                return;
                              }

                              const payload = { ...extraClassData, slot: selectedSlot };
                              const result = await addExtraClass(payload, selectedDate);
                              
                              if (result.success) {
                                setDaySchedule(prev => [...prev, { 
                                  ...payload, 
                                  isExtra: true, 
                                  status: result.finalStatus // Instantly push the true backend string to local state
                                }]);
                                setShowExtraClassForm(false);
                              } else {
                                setModalError(`Failed to save extra class: ${result.message}`);
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}