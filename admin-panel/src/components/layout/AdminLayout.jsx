import { useAdmin } from '../../context/AdminContext';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import ToastContainer from './ToastContainer';

export default function AdminLayout({ children }) {
  const { sidebarCollapsed } = useAdmin();

  return (
    <div className="admin-layout">
      <Sidebar />

      <div className={`admin-main ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        <TopBar />

        <main className="page-shell animate-fade-in" id="main-content" role="main">
          {children}
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}
