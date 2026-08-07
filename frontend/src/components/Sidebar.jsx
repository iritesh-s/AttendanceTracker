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
                    <NavLink to="/settings" className={navLinkClass}>Settings</NavLink>
                </nav>

                <div className="flex items-center justify-between border-t pt-4">
                    <span className="text-sm font-medium text-gray-600">
                        {user?.name || 'Student'}
                    </span>
                    <button 
                        onClick={logout}
                        className="text-sm text-red-500 font-semibold hover:text-red-700"
                    >
                        Logout
                    </button>
                </div>
            </div>
        </div>
    );
};

export default Sidebar;