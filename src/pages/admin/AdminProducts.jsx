import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import AdminSidebar from '../../components/AdminSidebar';
import { apiService } from '../../services/api';

const AdminProducts = () => {
  const { isLoggedIn, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: '',
    image: null
  });

  useEffect(() => {
    if (!isLoggedIn() || !isAdmin()) {
      navigate('/');
      return;
    }
    
    fetchProducts();
  }, [isLoggedIn, isAdmin, navigate]);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const response = await apiService.get('/products');
      if (response.data.success) {
        setProducts(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching products:', error);
      alert('Gagal memuat data produk');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingProduct(null);
    setFormData({ name: '', description: '', category: '', image: null });
    setSelectedImage(null);
    setImagePreview('');
    setShowModal(true);
  };

  const handleEdit = (product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      description: product.description,
      category: product.category,
      image: null
    });
    setSelectedImage(null);
    setImagePreview(product.image || '');
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Yakin ingin menghapus produk ini?')) {
      try {
        setLoading(true);
        const response = await apiService.delete(`/products/${id}`);
        if (response.data.success) {
          setProducts(products.filter(p => p.id !== id));
          alert('Produk berhasil dihapus');
        }
      } catch (error) {
        console.error('Error deleting product:', error);
        alert('Gagal menghapus produk');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      setLoading(true);
      const submitData = new FormData();
      
      submitData.append('name', formData.name);
      submitData.append('description', formData.description);
      submitData.append('category', formData.category);
      
      if (selectedImage) {
        submitData.append('image', selectedImage);
      }

      let response;
      if (editingProduct) {
        response = await apiService.put(`/products/${editingProduct.id}`, submitData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });
      } else {
        response = await apiService.post('/products', submitData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });
      }

      if (response.data.success) {
        await fetchProducts(); // Refresh the list
        setShowModal(false);
        alert(editingProduct ? 'Produk berhasil diperbarui' : 'Produk berhasil ditambahkan');
      }
    } catch (error) {
      console.error('Error saving product:', error);
      alert('Gagal menyimpan produk');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  // Drag and drop handlers
  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageFile(e.dataTransfer.files[0]);
    }
  }, []);

  const handleImageFile = (file) => {
    if (file && file.type.startsWith('image/')) {
      setSelectedImage(file);
      
      // Create preview
      const reader = new FileReader();
      reader.onload = (e) => {
        setImagePreview(e.target.result);
      };
      reader.readAsDataURL(file);
    } else {
      alert('File harus berupa gambar');
    }
  };

  const handleFileInput = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleImageFile(e.target.files[0]);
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
          <h1>Kelola Produk</h1>
          <button onClick={handleAdd} className="add-button" disabled={loading}>
            Tambah Produk
          </button>
        </div>
        
        {loading && <div className="loading">Memuat...</div>}
        
        <div className="table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Nama</th>
                <th>Deskripsi</th>
                <th>Kategori</th>
                <th>Gambar</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {products.map(product => (
                <tr key={product.id}>
                  <td>{product.id}</td>
                  <td>{product.name}</td>
                  <td>{product.description}</td>
                  <td>{product.category}</td>
                  <td>
                    {product.image && (
                      <img 
                        src={product.image.startsWith('http') ? product.image : `http://localhost:3001${product.image}`} 
                        alt={product.name} 
                        className="table-image" 
                        style={{width: '50px', height: '50px', objectFit: 'cover', borderRadius: '4px'}}
                      />
                    )}
                  </td>
                  <td>
                    <button 
                      onClick={() => handleEdit(product)}
                      className="edit-button"
                      disabled={loading}
                    >
                      Edit
                    </button>
                    <button 
                      onClick={() => handleDelete(product.id)}
                      className="delete-button"
                      disabled={loading}
                    >
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showModal && (
          <div className="modal-overlay">
            <div className="modal">
              <h3>{editingProduct ? 'Edit Produk' : 'Tambah Produk'}</h3>
              <form onSubmit={handleSubmit}>
                <div className="form-group">
                  <label>Nama Produk</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label>Deskripsi</label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label>Kategori</label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Pilih Kategori</option>
                    <option value="MOBA">MOBA</option>
                    <option value="Battle Royale">Battle Royale</option>
                    <option value="RPG">RPG</option>
                    <option value="Strategy">Strategy</option>
                    <option value="Sports">Sports</option>
                  </select>
                </div>
                
                <div className="form-group">
                  <label>Gambar Produk</label>
                  <div 
                    className={`image-upload-area ${dragActive ? 'drag-active' : ''}`}
                    onDragEnter={handleDrag}
                    onDragLeave={handleDrag}
                    onDragOver={handleDrag}
                    onDrop={handleDrop}
                    style={{
                      border: '2px dashed #ccc',
                      borderRadius: '8px',
                      padding: '20px',
                      textAlign: 'center',
                      cursor: 'pointer',
                      backgroundColor: dragActive ? '#f0f8ff' : '#fafafa',
                      borderColor: dragActive ? '#007bff' : '#ccc'
                    }}
                  >
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileInput}
                      style={{ display: 'none' }}
                      id="image-upload"
                    />
                    <label htmlFor="image-upload" style={{ cursor: 'pointer' }}>
                      {imagePreview ? (
                        <div>
                          <img 
                            src={imagePreview} 
                            alt="Preview" 
                            style={{
                              maxWidth: '200px',
                              maxHeight: '200px',
                              objectFit: 'cover',
                              borderRadius: '4px',
                              marginBottom: '10px'
                            }}
                          />
                          <p>Klik atau drag gambar baru untuk mengganti</p>
                        </div>
                      ) : (
                        <div>
                          <p>📷 Drag & drop gambar atau klik untuk upload</p>
                          <p style={{ fontSize: '14px', color: '#666' }}>
                            Format: JPG, PNG, GIF (Max: 5MB)
                          </p>
                        </div>
                      )}
                    </label>
                  </div>
                </div>
                
                <div className="modal-actions">
                  <button type="submit" className="save-button" disabled={loading}>
                    {loading ? 'Menyimpan...' : (editingProduct ? 'Update' : 'Tambah')}
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setShowModal(false)}
                    className="cancel-button"
                    disabled={loading}
                  >
                    Batal
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default AdminProducts;