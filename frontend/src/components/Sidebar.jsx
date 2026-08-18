import { useContext } from 'react';
import { NavLink } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

const Sidebar = () => {
    const { logout, user } = useContext(AuthContext);

    // Tailwind classes for active vs inactive links
    const navLinkClass = ({ isActive }) => 
        `block px-4 py-2 mt-2 text-sm font-semibold rounded-lg ${
            isActive ? 'bg-gray-200 text-gray-900' : 'text-gray-600 hover:bg-gray-200 hover:text-gray-900'
        }`;

    return (
        <div className="flex flex-col w-64 bg-white border-r h-screen px-4 py-8">
            <h2 className="text-3xl font-bold text-gray-800 text-center mb-8">Tracker</h2>
            
            <div className="flex flex-col justify-between flex-1 mt-6">
                <nav>
                    <NavLink to="/dashboard" className={navLinkClass}>Dashboard</NavLink>
                    <NavLink to="/courses" className={navLinkClass}>Courses</NavLink>
                    <NavLink to="/calendar" className={navLinkClass}>Calendar</NavLink>
                    {/* Renamed from Settings to Semesters */}
                    <NavLink to="/semesters" className={navLinkClass}>Semesters</NavLink>
                </nav>

                {/* Expanded User Details Section */}
                <div className="border-t pt-4">
                    <div className="px-2 mb-4">
                        {/* Changed user?.name to user?.fullName to match your Mongoose schema */}
                        <p className="text-sm font-bold text-gray-800 truncate">
                            {user?.fullName || 'Student'}
                        </p>
                        <p className="text-xs text-gray-500 font-medium truncate mt-1">
                            @{user?.username || 'username'}
                        </p>
                        <p className="text-xs text-gray-400 truncate">
                            {user?.email || 'email@example.com'}
                        </p>
                    </div>
                    <button 
                        onClick={logout}
                        className="w-full text-center py-2 text-sm text-red-600 font-semibold hover:bg-red-50 rounded-lg transition-colors"
                    >
                        Logout
                    </button>
                </div>
            </div>
        </div>
    );
};

export default Sidebar;