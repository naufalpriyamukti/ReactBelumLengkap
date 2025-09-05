import React, { useState, useEffect } from 'react';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import ProductCard from '../../components/ProductCard';
import Carousel from '../../components/Carousel';
import { apiService } from '../../services/api';
import '../../css/user.css';

const UserHome = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const response = await apiService.get('/products');
      if (response.data.success) {
        setProducts(response.data.data);
      } else {
        setError('Gagal memuat produk');
      }
    } catch (err) {
      console.error('Error fetching products:', err);
      setError('Gagal memuat produk. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="user-home">
      <Navbar />
      
      <main className="main-content">
        <Carousel />
        
        <section className="products-section">
          <div className="container">
            <h2>Produk Populer</h2>
            <div className="products-grid">
              {loading ? (
                <div className="loading">Loading products...</div>
              ) : error ? (
                <div className="error-message">{error}</div>
              ) : (
                products.map(product => (
                  <ProductCard key={product.id} product={product} />
                ))
              )}
            </div>
          </div>
        </section>
      </main>
      
      <Footer />
    </div>
  );
};

export default UserHome;