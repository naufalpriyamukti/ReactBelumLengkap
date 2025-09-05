import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import AdminSidebar from '../../components/AdminSidebar';
import { apiService } from '../../services/api';

const AdminItems = () => {
  const { isLoggedIn, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [products, setProducts] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    amount: '',
    currency: 'IDR',
    product_id: '',
    image: null
  });

  useEffect(() => {
    if (!isLoggedIn() || !isAdmin()) {
      navigate('/');
      return;
    }
    
    fetchItems();
    fetchProducts();
  }, [isLoggedIn, isAdmin, navigate]);

  const fetchItems = async () => {
    try {
      setLoading(true);
      const response = await apiService.get('/items');
      if (response.data.success) {
        setItems(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching items:', error);
      alert('Gagal memuat data item');
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const response = await apiService.get('/products');
      if (response.data.success) {
        setProducts(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching products:', error);
    }
  };

  const handleAdd = () => {
    setEditingItem(null);
    setFormData({
      name: '',
      description: '',
      price: '',
      amount: '',
      currency: 'IDR',
      product_id: '',
      image: null
    });
    setSelectedImage(null);
    setImagePreview('');
    setShowModal(true);
  };

  const handleEdit = (item) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      description: item.description || '',
      price: item.price,
      amount: item.amount,
      currency: item.currency || 'IDR',
      product_id: item.product_id,
      image: null
    });
    setSelectedImage(null);
    setImagePreview(item.image || '');
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Yakin ingin menghapus item ini?')) {
      try {
        setLoading(true);
        const response = await apiService.delete(`/items/${id}`);
        if (response.data.success) {
          setItems(items.filter(i => i.id !== id));
          alert('Item berhasil dihapus');
        }
      } catch (error) {
        console.error('Error deleting item:', error);
        alert('Gagal menghapus item');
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
      submitData.append('price', formData.price);
      submitData.append('amount', formData.amount);
      submitData.append('currency', formData.currency);
      submitData.append('product_id', formData.product_id);
      
      if (selectedImage) {
        submitData.append('image', selectedImage);
      }

      let response;
      if (editingItem) {
        response = await apiService.put(`/items/${editingItem.id}`, submitData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });
      } else {
        response = await apiService.post('/items', submitData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });
      }

      if (response.data.success) {
        await fetchItems(); // Refresh the list
        setShowModal(false);
        alert(editingItem ? 'Item berhasil diperbarui' : 'Item berhasil ditambahkan');
      }
    } catch (error) {
      console.error('Error saving item:', error);
      alert('Gagal menyimpan item');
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

  const getProductName = (productId) => {
    const product = products.find(p => p.id === productId);
    return product ? product.name : 'Unknown Product';
  };

  if (!isLoggedIn() || !isAdmin()) {
    return null;
  }

  return (
    <div className="admin-layout">
      <AdminSidebar />
      
      <main className="admin-main">
        <div className="admin-header">
          <h1>Kelola Item</h1>
          <button onClick={handleAdd} className="add-button" disabled={loading}>
            Tambah Item
          </button>
        </div>
        
        {loading && <div className="loading">Memuat...</div>}
        
        <div className="table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Nama Item</th>
                <th>Produk</th>
                <th>Harga</th>
                <th>Jumlah</th>
                <th>Gambar</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {items.map(item => (
                <tr key={item.id}>
                  <td>{item.id}</td>
                  <td>{item.name}</td>
                  <td>{getProductName(item.product_id)}</td>
                  <td>Rp {item.price?.toLocaleString()}</td>
                  <td>{item.amount}</td>
                  <td>
                    {item.image && (
                      <img 
                        src={item.image.startsWith('http') ? item.image : `http://localhost:3001${item.image}`} 
                        alt={item.name} 
                        className="table-image" 
                        style={{width: '50px', height: '50px', objectFit: 'cover', borderRadius: '4px'}}
                      />
                    )}
                  </td>
                  <td>
                    <button 
                      onClick={() => handleEdit(item)}
                      className="edit-button"
                      disabled={loading}
                    >
                      Edit
                    </button>
                    <button 
                      onClick={() => handleDelete(item.id)}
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
              <h3>{editingItem ? 'Edit Item' : 'Tambah Item'}</h3>
              <form onSubmit={handleSubmit}>
                <div className="form-group">
                  <label>Produk</label>
                  <select
                    name="product_id"
                    value={formData.product_id}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Pilih Produk</option>
                    {products.map(product => (
                      <option key={product.id} value={product.id}>
                        {product.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Nama Item</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Contoh: 86 Diamonds"
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label>Deskripsi</label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    placeholder="Deskripsi item..."
                  />
                </div>

                <div className="form-group">
                  <label>Jumlah/Amount</label>
                  <input
                    type="text"
                    name="amount"
                    value={formData.amount}
                    onChange={handleChange}
                    placeholder="Contoh: 86 Diamonds, 100 UC"
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label>Harga</label>
                  <input
                    type="number"
                    name="price"
                    value={formData.price}
                    onChange={handleChange}
                    min="0"
                    step="100"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Mata Uang</label>
                  <select
                    name="currency"
                    value={formData.currency}
                    onChange={handleChange}
                  >
                    <option value="IDR">IDR (Rupiah)</option>
                    <option value="USD">USD (Dollar)</option>
                  </select>
                </div>
                
                <div className="form-group">
                  <label>Gambar Item</label>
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
                    {loading ? 'Menyimpan...' : (editingItem ? 'Update' : 'Tambah')}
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

export default AdminItems;