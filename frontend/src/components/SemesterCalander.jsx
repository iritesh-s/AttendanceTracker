import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  X,
  Plus,
  CheckCircle,
  XCircle,
  MinusCircle,
  Calendar as calendarIcon
} from 'lucide-react';
import api from '../api/axios';

const ALL_SLOTS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'LAB', 'SEMINAR'];

const fetchScheduleForDate = async (dateStr) => {
  const response = await api.get(`attendanceEngine/schedule/${dateStr}`)
  return response.data.data.classes;
}
// Mock Data structure based on your backend response models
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
  const [showExtraClassForm, setShowExtraClassForm] = useState(false);
  const [extraClassData, setExtraClassData] = useState({ courseId: '', slot: '', status: 'Extra_Class_Added' });

  // Generate calendar matrix for current visible month
  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    const days = [];
    const startDayOfWeek = firstDayOfMonth.getDay(); // 0 = Sunday

    // Padding for previous month days
    for (let i = 0; i < startDayOfWeek; i++) {
      days.push({ isPadding: true, date: null });
    }

    // Days of the month
    for (let day = 1; day <= lastDayOfMonth.getDate(); day++) {
      const date = new Date(year, month, day);
      date.setHours(0, 0, 0, 0);

      const yyyy = year;
      const mm = String(month + 1).padStart(2, '0');
      const dd = String(day).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;

      const isWeekend = date.getDay() === 0 || date.getDay() === 6;
      const isOutOfSem = date < new Date(semStart.setHours(0, 0, 0, 0)) || date > new Date(semEnd.setHours(0, 0, 0, 0));

      // Check Holiday
      const isHoliday = isWeekend || semester.holidays.some(h => {
        const hDate = new Date(h.date).toISOString().split('T')[0];
        return hDate === dateStr;
      });

      // Check Exam
      const isExam = semester.exams.some(e => {
        const eStart = new Date(e.startingDate).toISOString().split('T')[0];
        const eEnd = new Date(e.endingDate).toISOString().split('T')[0];
        return dateStr >= eStart && dateStr <= eEnd;
      });

      // Determine Tile Color Category
      let category = 'class'; // default green
      if (isOutOfSem) {
        category = 'disabled';
      } else if (isExam) {
        category = 'exam'; // Yellow
      } else if (isHoliday) {
        category = 'holiday'; // Pink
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

  // Month Navigation Handlers
  const handlePrevMonth = () => {
    setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  // Day Click Handler
  const handleDayClick = async (dayObj) => {
    if (dayObj.category === 'disabled') return;

    setSelectedDate(dayObj);
    const response = await fetchScheduleForDate(dayObj.dateStr)

    console.log(response)
    setDaySchedule(response);
  };

  // Helper to get styling by category
  const getCategoryStyles = (category) => {
    switch (category) {
      case 'exam':
        return 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200';
      case 'holiday':
        return 'bg-pink-100 text-pink-900 border-pink-300 hover:bg-pink-200';
      case 'class':
        return 'bg-emerald-100 text-emerald-900 border-emerald-300 hover:bg-emerald-200';
      default:
        return 'bg-gray-50 text-gray-400 border-gray-100 cursor-not-allowed opacity-50';
    }
  };
const addExtraClass = async (extraClassData, selectedDateObj) => {
  try {
    const dateStr = selectedDateObj?.dateStr || selectedDateObj;

    // 1. Fetch semester info safely
    const semesterRes = await api(`/semester/getSem/${dateStr}`);
    const semNum = semesterRes?.data?.data?.semester?.semesterNumber;

    if (!semNum) {
      console.error('No active semester found for date:', dateStr);
      return;
    }
    let formattedStatus = extraClassData.status;
    if (formattedStatus === 'Present') formattedStatus = 'Extra_Class_Added';
    if (formattedStatus === 'Absent') formattedStatus = 'Extra_Class_Absent';

    const response = await api.post('/attendanceLog/create', {
      courseCode: extraClassData.courseCode,
      slot: extraClassData.slot,
      type: formattedStatus,
      date: dateStr,
      semesterNumber: semNum
    });

    return { 
      success: true, 
      data: response.data 
    };

  } catch (error) {
    console.error('Network error adding extra class:', error);
    const errorMessage = error.response?.data?.message || error.message || 'Failed to save class.';
    console.log(error.response)
    return { 
      success: false, 
      message: errorMessage 
    };
  }
};
  const occupiedSlots = new Set(
    (daySchedule || []).map(item => item.slot?.trim().toLowerCase())
  );

  const availableSlots = ALL_SLOTS.filter(
    slot => !occupiedSlots.has(slot.trim().toLowerCase())
  );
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
          <button
            onClick={handlePrevMonth}
            className="p-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
          >
            ←
          </button>
          <span className="font-semibold text-gray-800 text-base min-w-[140px] text-center">
            {currentMonth.toLocaleString('default', { month: 'long', year: 'numeric' })}
          </span>
          <button
            onClick={handleNextMonth}
            className="p-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
          >
            →
          </button>
        </div>
      </div>

      {/* 2. Color Scheme Legend */}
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
          <div key={d} className={`text-center py-2 text-xs font-semibold ${i === 0 || i === 6 ? 'text-pink-600' : 'text-gray-500'}`}>
            {d}
          </div>
        ))}

        {calendarDays.map((dayObj, index) => {
          if (dayObj.isPadding) {
            return <div key={`pad-${index}`} className="aspect-square rounded-xl bg-gray-50/50" />;
          }

          return (
            <button
              key={dayObj.dateStr}
              onClick={() => handleDayClick(dayObj)}
              className={`aspect-square p-1.5 rounded-xl border transition-all duration-150 flex flex-col justify-between ${getCategoryStyles(dayObj.category)} ${dayObj.isToday ? 'ring-2 ring-indigo-600 ring-offset-2' : ''
                }`}
            >
              <span className={`text-xs font-bold ${dayObj.isToday ? 'text-indigo-600 font-black' : ''}`}>
                {dayObj.dayNumber}
              </span>

              {/* Category Indicator Dot */}
              {dayObj.category !== 'disabled' && (
                <div className="self-end">
                  <span className={`block w-1.5 h-1.5 rounded-full ${dayObj.category === 'exam' ? 'bg-amber-500' :
                      dayObj.category === 'holiday' ? 'bg-pink-500' : 'bg-emerald-500'
                    }`} />
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* 4. Day Schedule & Attendance Management Modal */}
      {selectedDate && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl border border-gray-100 overflow-hidden">

            {/* Modal Header */}
            <div className="p-5 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-gray-900 text-lg">
                  {selectedDate.date.toLocaleDateString('default', { weekday: 'long', month: 'short', day: 'numeric' })}
                </h3>
                <span className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${selectedDate.category === 'exam' ? 'bg-amber-100 text-amber-800' :
                    selectedDate.category === 'holiday' ? 'bg-pink-100 text-pink-800' : 'bg-emerald-100 text-emerald-800'
                  }`}>
                  {selectedDate.category === 'holiday' ? 'Holiday / Weekend' : `${selectedDate.category} Day`}
                </span>
              </div>
              <button
                onClick={() => { setSelectedDate(null); setShowExtraClassForm(false); }}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-200"
              >
                ✕
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-5 space-y-4 max-h-[60vh] overflow-y-auto">

              {/* Schedule List */}
              {daySchedule.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-6">No scheduled classes logged for this day.</p>
              ) : (
                <div className="space-y-3">
                  {daySchedule.map((item, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50 flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-gray-900 text-sm">{item.courseCode}</span>
                          {item.isExtra && (
                            <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] font-semibold">
                              Extra Class
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500">{item.courseName} • {item.slot}</p>
                      </div>

                      {/* Status Selector */}
                      <select
                        value={item.status}
                        onChange={(e) => {
                          const updated = [...daySchedule];
                          updated[idx].status = e.target.value;
                          setDaySchedule(updated);
                          // TODO: Call API to update/create log
                        }}
                        className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="Not Marked">Present</option>
                        <option value="Absent">Absent</option>
                        <option value="Class_Cancelled">Cancelled</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}

              {/* Add Extra Class Section */}
              {!showExtraClassForm ? (
  <button
    onClick={() => {
  setExtraClassData({ 
    courseCode: '', 
    slot: availableSlots[0] || '', 
    status: 'Extra_Class_Added' 
  });
  setShowExtraClassForm(true);
}}
    className="w-full py-2.5 border-2 border-dashed border-gray-200 rounded-xl text-xs font-semibold text-gray-600 hover:border-indigo-400 hover:text-indigo-600 transition-colors flex items-center justify-center gap-1.5"
  >
    + Add Extra Class
  </button>
) : (
  <div className="p-4 rounded-xl border border-indigo-100 bg-indigo-50/30 space-y-3">
    <h4 className="text-xs font-bold text-indigo-900">Log Extra Class</h4>

    {availableSlots.length === 0 ? (
      <p className="text-xs text-amber-600 font-medium">
        All slots for this date are already occupied!
      </p>
    ) : (
      <>
        <div className="grid grid-cols-2 gap-2">
          <input 
            type="text" 
            placeholder="Course Code (e.g. CS101)" 
            value={extraClassData.courseCode || ''}
            onChange={e => setExtraClassData({ ...extraClassData, courseCode: e.target.value })}
            className="text-xs p-2 rounded-lg border border-gray-200 bg-white focus:outline-none"
          />

          {/* Slot Dropdown with Only Available Slots */}
          <select
            value={extraClassData.slot || ''}
            onChange={e => setExtraClassData({ ...extraClassData, slot: e.target.value })}
            className="text-xs p-2 rounded-lg border border-gray-200 bg-white focus:outline-none"
          >
            <option value="" disabled>Select Slot</option>
            {availableSlots.map(slot => (
              <option key={slot} value={slot}>{slot}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <select
            value={extraClassData.status || 'Extra_Class_Added'}
            onChange={e => setExtraClassData({ ...extraClassData, status: e.target.value })}
            className="text-xs p-2 rounded-lg border border-gray-200 bg-white focus:outline-none"
          >
            <option value="Extra_Class_Added">Present</option>
            <option value="Extra_Class_Absent">Absent</option>
          </select>

          <div className="flex gap-2">
            <button 
              onClick={() => setShowExtraClassForm(false)}
              className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-100"
            >
              Cancel
            </button>
            <button 
              onClick={async () => {
                    const selectedSlot = extraClassData.slot || availableSlots[0];
                    if (!extraClassData.courseCode || !selectedSlot) {
                      alert('Please fill out both Course Code and Slot.');
                      return;
                    }

                    const payload = { ...extraClassData, slot: selectedSlot };

                    // 1. Call Backend API FIRST
                    const result = await addExtraClass(payload, selectedDate);
                    
                    // 2. Only update UI state IF backend saved successfully
                    if (result.success) {
                      setDaySchedule(prev => [...prev, { ...payload, isExtra: true }]);
                      setShowExtraClassForm(false);
                      setExtraClassData({ courseCode: '', slot: '', status: 'Extra_Class_Added' });
                    } else {
                      // 3. Show error and keep form open so user can fix issues
                      alert(`Error: ${result.message}`);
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