import React, { useEffect, useState, useMemo } from 'react';
import { User, Order, MenuItem } from '../types';
import { supabaseService } from '../services/supabaseService';
import { Clock, CheckCircle2, Flame, ChefHat, Settings, Search, Plus, Save, X, UtensilsCrossed, History } from 'lucide-react';

interface ChefViewProps {
  user: User;
}

interface ProductFormState {
    name: string;
    category: 'Starter' | 'Main' | 'Dessert' | 'Beverage';
    price: number;
    image: string;
    description: string;
    available: boolean;
}
  
const initialProductState: ProductFormState = {
    name: '',
    category: 'Main',
    price: 0,
    image: 'https://picsum.photos/200',
    description: '',
    available: true
};

interface OrderCardProps {
  order: Order;
  onStatusUpdate?: (id: string, status: 'cooking' | 'ready') => void;
  isHistory?: boolean;
}

const OrderCard: React.FC<OrderCardProps> = ({ order, onStatusUpdate, isHistory }) => {
    const timeElapsed = Math.floor((new Date().getTime() - new Date(order.createdAt).getTime()) / 60000);
    
    // Determine styles based on status
    let bgClass = 'bg-white border-gray-200';
    let headerClass = 'bg-gray-50';
    
    if (order.status === 'pending') {
        bgClass = 'bg-white border-red-100';
        headerClass = 'bg-red-50';
    } else if (order.status === 'cooking') {
        bgClass = 'bg-orange-50 border-orange-200';
        headerClass = 'bg-orange-100';
    } else if (order.status === 'ready') {
        bgClass = 'bg-green-50 border-green-200';
        headerClass = 'bg-green-100';
    } else if (order.status === 'served') {
        bgClass = 'bg-gray-50 border-gray-200 opacity-75';
        headerClass = 'bg-gray-100';
    }
    
    return (
      <div className={`rounded-xl shadow-sm border overflow-hidden flex flex-col ${bgClass} h-auto max-h-[500px]`}>
        {/* Header - Fixed */}
        <div className={`p-4 flex justify-between items-start shrink-0 ${headerClass}`}>
          <div>
            <h3 className="text-xl font-bold text-gray-900">{order.tableNumber}</h3>
            <p className="text-xs text-gray-600 mt-1">Server: {order.serverName}</p>
          </div>
          <div className="flex flex-col items-end gap-1">
             <div className="flex items-center gap-1 text-xs font-semibold bg-white/50 px-2 py-1 rounded">
                <Clock size={12} />
                {timeElapsed} min ago
             </div>
             {isHistory && (
                 <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                     order.status === 'served' ? 'bg-gray-200 text-gray-600' : 'bg-green-200 text-green-700'
                 }`}>
                     {order.status}
                 </span>
             )}
          </div>
        </div>
        
        {/* Scrollable Items List */}
        <div className="p-4 flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent min-h-0">
          <ul className="space-y-3">
            {order.items.map((item, i) => (
              <li key={i} className="flex justify-between items-center text-gray-800 font-medium pb-2 border-b border-gray-100 last:border-0">
                <span>{item.quantity}x <span className="text-lg">{item.name}</span></span>
              </li>
            ))}
          </ul>
        </div>
  
        {/* Footer Actions - Fixed */}
        {!isHistory && onStatusUpdate && (
            <div className="p-4 bg-gray-50 border-t border-gray-100 mt-auto shrink-0">
            {order.status === 'pending' ? (
                <button 
                    onClick={() => onStatusUpdate(order.id, 'cooking')}
                    className="w-full flex items-center justify-center gap-2 bg-orange-600 hover:bg-orange-700 text-white py-3 rounded-lg font-semibold transition-all"
                >
                    <Flame size={18} /> Start Cooking
                </button>
            ) : (
                <button 
                    onClick={() => onStatusUpdate(order.id, 'ready')}
                    className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-semibold transition-all"
                >
                    <CheckCircle2 size={18} /> Order Ready
                </button>
            )}
            </div>
        )}
      </div>
    );
};

export const ChefView: React.FC<ChefViewProps> = ({ user }) => {
  const [activeTab, setActiveTab] = useState<'kds' | 'menu' | 'history'>('kds');
  
  // Order State
  const [orders, setOrders] = useState<Order[]>([]);

  // Menu/Admin State
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<MenuItem | null>(null);
  const [productForm, setProductForm] = useState<ProductFormState>(initialProductState);

  useEffect(() => {
    if (activeTab === 'kds') {
        fetchActiveOrders();
        const interval = setInterval(fetchActiveOrders, 5000);
        return () => clearInterval(interval);
    } else if (activeTab === 'history') {
        fetchHistoryOrders();
        const interval = setInterval(fetchHistoryOrders, 15000); // Poll history less frequently
        return () => clearInterval(interval);
    } else {
        fetchMenu();
    }
  }, [activeTab]);

  const fetchActiveOrders = async () => {
    const active = await supabaseService.getOrders(['pending', 'cooking']);
    active.sort((a, b) => {
        if (a.status === b.status) {
            return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        }
        return a.status === 'pending' ? -1 : 1;
    });
    setOrders(active);
  };

  const fetchHistoryOrders = async () => {
      const history = await supabaseService.getOrders(['ready', 'served']);
      // Sort by newest updated/created
      history.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      setOrders(history);
  };

  const fetchMenu = async () => {
      const items = await supabaseService.getMenuItems();
      setMenuItems(items);
  };

  const updateStatus = async (orderId: string, newStatus: 'cooking' | 'ready') => {
    await supabaseService.updateOrder(orderId, { status: newStatus });
    // Immediately refresh to show changes (item will disappear if 'ready')
    fetchActiveOrders();
  };

  // --- Admin/Menu Handlers ---

  const handleOpenProductModal = (product?: MenuItem) => {
    if (product) {
        setEditingProduct(product);
        setProductForm({
            name: product.name,
            category: product.category,
            price: product.price,
            image: product.image,
            description: product.description,
            available: product.available
        });
    } else {
        setEditingProduct(null);
        setProductForm(initialProductState);
    }
    setIsProductModalOpen(true);
  };

  const handleSaveProduct = async () => {
    if (!productForm.name || productForm.price <= 0) return;
    
    if (editingProduct) {
        await supabaseService.updateMenuItem(editingProduct.id, productForm);
    } else {
        await supabaseService.addMenuItem(productForm);
    }
    
    setIsProductModalOpen(false);
    fetchMenu();
  };

  const handleDeleteProduct = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this product?')) {
        await supabaseService.deleteMenuItem(id);
        fetchMenu();
    }
  };

  const toggleStock = async (item: MenuItem) => {
    await supabaseService.updateMenuItem(item.id, { available: !item.available });
    fetchMenu();
  };

  const filteredMenu = useMemo(() => {
    return menuItems.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = categoryFilter === 'All' || item.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [searchTerm, categoryFilter, menuItems]);

  const categories = ['All', ...new Set(menuItems.map(i => i.category))];

  // For badges in header (optional, only calculated when we have active orders)
  const pendingCount = activeTab === 'kds' ? orders.filter(o => o.status === 'pending').length : 0;
  const cookingCount = activeTab === 'kds' ? orders.filter(o => o.status === 'cooking').length : 0;

  return (
    <div className="h-[calc(100vh-64px)] overflow-hidden bg-gray-100 flex flex-col relative">
       
       {/* Product Modal */}
       {isProductModalOpen && (
          <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
                  <div className="p-4 border-b flex justify-between items-center bg-gray-50">
                      <h3 className="font-bold text-lg text-gray-800">{editingProduct ? 'Edit Product' : 'Add New Product'}</h3>
                      <button onClick={() => setIsProductModalOpen(false)} className="p-2 hover:bg-gray-200 rounded-full"><X size={20} /></button>
                  </div>
                  <div className="p-6 overflow-y-auto space-y-4">
                      <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Product Name</label>
                          <input type="text" className="w-full p-2 border rounded-lg" value={productForm.name} onChange={e => setProductForm({...productForm, name: e.target.value})} />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Price (₹)</label>
                            <input type="number" className="w-full p-2 border rounded-lg" value={productForm.price} onChange={e => setProductForm({...productForm, price: parseFloat(e.target.value)})} />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                            <select className="w-full p-2 border rounded-lg" value={productForm.category} onChange={e => setProductForm({...productForm, category: e.target.value as any})}>
                                <option value="Starter">Starter</option>
                                <option value="Main">Main</option>
                                <option value="Dessert">Dessert</option>
                                <option value="Beverage">Beverage</option>
                            </select>
                          </div>
                      </div>
                      <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                          <textarea className="w-full p-2 border rounded-lg" rows={2} value={productForm.description} onChange={e => setProductForm({...productForm, description: e.target.value})} />
                      </div>
                      <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Image URL</label>
                          <input type="text" className="w-full p-2 border rounded-lg text-xs" value={productForm.image} onChange={e => setProductForm({...productForm, image: e.target.value})} />
                      </div>
                      <div className="flex items-center gap-2">
                          <input type="checkbox" id="available" className="w-5 h-5 rounded text-orange-600" checked={productForm.available} onChange={e => setProductForm({...productForm, available: e.target.checked})} />
                          <label htmlFor="available" className="text-gray-700 font-medium">In Stock</label>
                      </div>
                  </div>
                  <div className="p-4 border-t bg-gray-50 flex justify-end gap-3">
                      <button onClick={() => setIsProductModalOpen(false)} className="px-4 py-2 text-gray-600 font-medium hover:bg-gray-100 rounded-lg">Cancel</button>
                      <button onClick={handleSaveProduct} className="px-4 py-2 bg-orange-600 text-white font-medium rounded-lg hover:bg-orange-700 flex items-center gap-2">
                          <Save size={18} /> Save Product
                      </button>
                  </div>
              </div>
          </div>
       )}

       {/* Header with Navigation */}
       <div className="bg-white shadow-sm p-4 z-10 flex justify-between items-center shrink-0 overflow-x-auto gap-4">
            <div className="flex items-center gap-3 shrink-0">
                <div className="bg-orange-100 p-2 rounded-lg text-orange-600">
                    <ChefHat size={24} />
                </div>
                <h1 className="text-xl font-bold text-gray-800 hidden sm:block">Chef Dashboard</h1>
            </div>
            
            <div className="flex bg-gray-100 p-1 rounded-lg shrink-0">
                <button 
                    onClick={() => setActiveTab('kds')}
                    className={`px-3 sm:px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'kds' ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                    Kitchen
                </button>
                <button 
                    onClick={() => setActiveTab('history')}
                    className={`px-3 sm:px-4 py-2 rounded-md text-sm font-medium flex items-center gap-2 transition-all ${activeTab === 'history' ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                    <History size={16} /> 
                    <span className="hidden sm:inline">History</span>
                </button>
                <button 
                    onClick={() => setActiveTab('menu')}
                    className={`px-3 sm:px-4 py-2 rounded-md text-sm font-medium flex items-center gap-2 transition-all ${activeTab === 'menu' ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                    <Settings size={16} /> 
                    <span className="hidden sm:inline">Menu</span>
                </button>
            </div>

            {activeTab === 'kds' && (
                <div className="hidden lg:flex gap-4 text-sm font-medium shrink-0">
                    <span className="flex items-center gap-2 text-red-600 bg-red-50 px-3 py-1 rounded-full border border-red-100">
                        Pending: {pendingCount}
                    </span>
                    <span className="flex items-center gap-2 text-orange-600 bg-orange-50 px-3 py-1 rounded-full border border-orange-100">
                        Cooking: {cookingCount}
                    </span>
                </div>
            )}
       </div>

       {/* Main Content */}
       <div className="flex-1 overflow-hidden">
           {activeTab === 'menu' ? (
               <div className="h-full flex flex-col bg-gray-50">
                   {/* Menu Manager Toolbar */}
                   <div className="p-4 bg-white border-b border-gray-200 flex flex-col md:flex-row gap-4 items-center justify-between">
                        <div className="flex gap-4 w-full md:w-auto">
                            <div className="relative flex-1 md:w-80">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                <input
                                    type="text"
                                    placeholder="Search menu items..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-orange-500 outline-none"
                                />
                            </div>
                        </div>
                        <div className="flex gap-4 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
                             {categories.map(cat => (
                                <button
                                key={cat}
                                onClick={() => setCategoryFilter(cat)}
                                className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${categoryFilter === cat ? 'bg-orange-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                                >
                                {cat}
                                </button>
                            ))}
                        </div>
                        <button onClick={() => handleOpenProductModal()} className="bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-lg font-bold shadow-md flex items-center gap-2 whitespace-nowrap">
                            <Plus size={18} /> Add Product
                        </button>
                   </div>

                   {/* Menu Grid */}
                   <div className="flex-1 overflow-y-auto p-6">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                            {filteredMenu.map(item => (
                                <div key={item.id} className="bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow p-4 flex flex-col">
                                    <div className="relative h-40 w-full rounded-lg overflow-hidden bg-gray-100 mb-4">
                                        <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                                        {!item.available && (
                                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                                                <span className="text-white font-bold uppercase border-2 border-white px-3 py-1 rounded tracking-wide">Out of Stock</span>
                                            </div>
                                        )}
                                        <div className="absolute top-2 right-2 bg-white/90 backdrop-blur px-2 py-1 rounded text-xs font-bold text-gray-800 shadow-sm">
                                            ₹{item.price}
                                        </div>
                                    </div>
                                    
                                    <h3 className="font-bold text-gray-800 text-lg mb-1">{item.name}</h3>
                                    <p className="text-sm text-gray-500 line-clamp-2 mb-4 flex-1">{item.description}</p>
                                    
                                    <div className="space-y-3 pt-2 border-t border-gray-100">
                                        <button 
                                            onClick={() => toggleStock(item)} 
                                            className={`w-full py-2 rounded-lg text-sm font-bold shadow-sm transition-all border ${
                                                item.available 
                                                    ? 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100' 
                                                    : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                                            }`}
                                        >
                                            {item.available ? 'In Stock' : 'Out of Stock'}
                                        </button>

                                        <div className="flex gap-2">
                                            <button onClick={() => handleOpenProductModal(item)} className="flex-1 bg-blue-50 text-blue-600 py-2 rounded-lg text-sm font-medium hover:bg-blue-100 border border-blue-100">Edit</button>
                                            <button onClick={() => handleDeleteProduct(item.id)} className="flex-1 bg-gray-50 text-gray-600 py-2 rounded-lg text-sm font-medium hover:bg-gray-100 border border-gray-200">Delete</button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                   </div>
               </div>
           ) : (
               <div className="h-full overflow-y-auto p-6">
                   {activeTab === 'history' && <h2 className="text-xl font-bold text-gray-800 mb-6 flex items-center gap-2"><History size={24} className="text-orange-600"/> Completed Orders History</h2>}
                   
                   <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pb-20">
                       {orders.length === 0 ? (
                           <div className="col-span-full flex flex-col items-center justify-center text-gray-400 opacity-60 mt-20">
                               {activeTab === 'history' ? (
                                    <>
                                        <History size={64} className="mb-4" />
                                        <p className="text-xl font-semibold">No history found</p>
                                        <p>Completed orders will appear here.</p>
                                    </>
                               ) : (
                                    <>
                                        <ChefHat size={64} className="mb-4" />
                                        <p className="text-xl font-semibold">No active orders</p>
                                        <p>Kitchen is clear!</p>
                                    </>
                               )}
                           </div>
                       ) : (
                           orders.map(order => (
                                <OrderCard 
                                    key={order.id} 
                                    order={order} 
                                    onStatusUpdate={activeTab === 'kds' ? updateStatus : undefined} 
                                    isHistory={activeTab === 'history'}
                                />
                           ))
                       )}
                   </div>
               </div>
           )}
       </div>
    </div>
  );
};