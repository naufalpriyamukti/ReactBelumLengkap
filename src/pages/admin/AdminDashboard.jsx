import React, { useState, useEffect } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import AdminSidebar from '../../components/AdminSidebar';
import { apiService } from '../../services/api';
import '../../css/admin.css';

const AdminDashboard = () => {
  const { user, isLoggedIn, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalOrders: 0,
    totalRevenue: 0,
    pendingOrders: 0
  });

  useEffect(() => {
    if (!isLoggedIn() || !isAdmin()) {
      navigate('/');
      return;
    }
    
    fetchDashboardStats();
  }, [isLoggedIn, isAdmin, navigate]);

  const fetchDashboardStats = async () => {
    try {
      const response = await apiService.get('/reports/dashboard');
      if (response.data.success) {
        const data = response.data.data.overview;
        setStats({
          totalProducts: data.total_products || 0,
          totalOrders: data.total_orders || 0,
          totalRevenue: data.total_revenue || 0,
          pendingOrders: data.pending_orders || 0
        });
      }
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      // Fallback to default values on error
      setStats({
        totalProducts: 0,
        totalOrders: 0,
        totalRevenue: 0,
        pendingOrders: 0
      });
    }
  };

  if (!isLoggedIn() || !isAdmin()) {
    return null;
  }

  return (
    <div className="admin-layout">
      <AdminSidebar />
      
      <main className="admin-main">
        <div className="admin-header">
          <h1>Dashboard</h1>
          <div className="admin-user">
            Selamat datang, {user.username}
          </div>
        </div>
        
        <div className="dashboard-stats">
          <div className="stat-card">
            <div className="stat-icon">📦</div>
            <div className="stat-info">
              <h3>{stats.totalProducts}</h3>
              <p>Total Produk</p>
            </div>
          </div>
          
          <div className="stat-card">
            <div className="stat-icon">📋</div>
            <div className="stat-info">
              <h3>{stats.totalOrders}</h3>
              <p>Total Pesanan</p>
            </div>
          </div>
          
          <div className="stat-card">
            <div className="stat-icon">💰</div>
            <div className="stat-info">
              <h3>Rp {stats.totalRevenue.toLocaleString()}</h3>
              <p>Total Pendapatan</p>
            </div>
          </div>
          
          <div className="stat-card">
            <div className="stat-icon">⏳</div>
            <div className="stat-info">
              <h3>{stats.pendingOrders}</h3>
              <p>Pesanan Pending</p>
            </div>
          </div>
        </div>
        
        <div className="dashboard-charts">
          <div className="chart-card">
            <h3>Grafik Penjualan Mingguan</h3>
            <div className="chart-placeholder">
              [Chart will be implemented here]
            </div>
          </div>
          
          <div className="chart-card">
            <h3>Produk Terpopuler</h3>
            <div className="chart-placeholder">
              [Popular products chart will be implemented here]
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AdminDashboard;