import React, { useState, useEffect, useMemo } from 'react';
import { User, MenuItem, Order, OrderItem } from '../types';
import { TABLES } from '../constants';
import { supabaseService } from '../services/supabaseService';
import { Search, Plus, Minus, ShoppingBag, Clock, Edit2, X, ChevronUp, Filter, Settings, Printer } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface ServerViewProps {
  user: User;
}

export const ServerView: React.FC<ServerViewProps> = ({ user }) => {
  // Data State
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  
  // UI State
  const [activeTab, setActiveTab] = useState<'menu' | 'active'>('menu');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  
  // Cart/Order State
  const [selectedTable, setSelectedTable] = useState<string>('');
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    fetchOrders();
    fetchMenu();
    const interval = setInterval(fetchOrders, 5000); 
    return () => clearInterval(interval);
  }, [user.email]);

  const fetchOrders = async () => {
    // Filter orders by the current user's email
    const allOrders = await supabaseService.getOrders(
        ['pending', 'cooking', 'ready', 'served'],
        user.email
    );
    setOrders(allOrders.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()));
  };

  const fetchMenu = async () => {
      const items = await supabaseService.getMenuItems();
      setMenuItems(items);
  };

  // --- Billing Logic ---

  const generateBill = (order: Order) => {
    const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: [80, 200] // Thermal printer width (approx 80mm)
    });

    // 1. Header (Restaurant Name)
    doc.setFontSize(12);
    doc.text("Annapoorna Restaurant", 40, 10, { align: 'center' });
    doc.setFontSize(8);
    doc.text("123 Food Street, City", 40, 15, { align: 'center' });
    doc.text("Ph: +91 98765 43210", 40, 19, { align: 'center' });

    // 2. Order Details
    doc.text(`Date: ${new Date().toLocaleDateString()}`, 2, 25);
    doc.text(`Time: ${new Date().toLocaleTimeString()}`, 2, 29);
    doc.text(`Table: ${order.tableNumber}`, 2, 33);
    doc.text(`Order #: ${order.id.substring(0, 6).toUpperCase()}`, 2, 37);

    // 3. Items Table
    const tableBody = order.items.map(item => [
        item.name,
        item.quantity.toString(),
        (item.price * item.quantity).toFixed(2)
    ]);

    autoTable(doc, {
        head: [['Item', 'Qty', 'Amt']],
        body: tableBody,
        startY: 40,
        theme: 'plain', // Minimalist theme for receipts
        styles: { fontSize: 8, cellPadding: 1, overflow: 'linebreak' },
        headStyles: { fontStyle: 'bold' },
        columnStyles: {
            0: { }, // Allow name to flex/wrap
            1: { cellWidth: 10, halign: 'center' }, // Qty width
            2: { cellWidth: 15, halign: 'right' } // Amount width
        },
        margin: { left: 2, right: 2 }
    });

    // 4. Totals Calculation
    const finalY = (doc as any).lastAutoTable.finalY + 5;
    
    // Optional: Add Tax logic here if needed
    // const tax = order.totalAmount * 0.05; 
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text(`TOTAL: Rs ${order.totalAmount}`, 78, finalY, { align: 'right' });

    // 5. Footer
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text("Thank you for dining with us!", 40, finalY + 10, { align: 'center' });

    // 6. Save/Open
    doc.save(`Bill_${order.tableNumber}.pdf`);
  };

  // --- Cart Logic ---

  const addToCart = (item: MenuItem) => {
    if (!item.available) return;
    setCart(prev => {
      const existing = prev.find(i => i.menuItemId === item.id);
      if (existing) {
        return prev.map(i => i.menuItemId === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, {
        id: Math.random().toString(36).substr(2, 9),
        menuItemId: item.id,
        name: item.name,
        price: item.price,
        quantity: 1,
        status: 'pending'
      }];
    });
  };

  const updateCartQuantity = (itemId: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.id === itemId) {
        const newQty = Math.max(0, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }).filter(item => item.quantity > 0));
  };

  const placeOrder = async () => {
    if (!selectedTable || cart.length === 0) return;

    const totalAmount = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    if (editingOrderId) {
        // Update existing order: Replace items with current cart content
        await supabaseService.updateOrder(editingOrderId, {
          items: cart,
          totalAmount: totalAmount,
          updatedAt: new Date().toISOString()
        });
        setEditingOrderId(null);
    } else {
      // Create new order
      await supabaseService.createOrder({
        tableNumber: selectedTable,
        serverName: user.name,
        serverEmail: user.email, // Attach the server's email to the order
        items: cart,
        status: 'pending',
        totalAmount
      });
    }

    setCart([]);
    setSelectedTable('');
    setIsCartOpen(false); 
    fetchOrders();
    setActiveTab('active');
  };

  const startEditOrder = (order: Order) => {
    setEditingOrderId(order.id);
    setSelectedTable(order.tableNumber);
    // Deep copy existing items to cart so user can modify them
    setCart(order.items.map(item => ({...item}))); 
    setActiveTab('menu');
  };

  // --- Filtering ---

  const filteredMenu = useMemo(() => {
    return menuItems.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = categoryFilter === 'All' || item.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [searchTerm, categoryFilter, menuItems]);

  const categories = ['All', ...new Set(menuItems.map(i => i.category))];
  const cartTotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  // --- Render Helpers ---

  const renderCartItems = () => (
    <div className="space-y-4">
        {cart.length === 0 ? (
          <div className="text-center text-gray-400 mt-10">
            <p>Cart is empty</p>
            <p className="text-xs">Select items from the menu</p>
          </div>
        ) : (
          cart.map(item => (
            <div key={item.id} className="flex justify-between items-start border-b border-gray-50 pb-3 last:border-0">
              <div className="flex-1">
                <p className="font-medium text-gray-800">{item.name}</p>
                <p className="text-sm text-gray-500">₹{item.price} x {item.quantity}</p>
                {item.status !== 'pending' && <span className="text-[10px] uppercase bg-gray-100 px-1 rounded text-gray-500">{item.status}</span>}
              </div>
              <div className="flex items-center gap-3 bg-gray-100 rounded-lg p-1">
                <button onClick={() => updateCartQuantity(item.id, -1)} className="p-1 hover:bg-white rounded shadow-sm transition-all"><Minus size={14} /></button>
                <span className="text-sm font-semibold w-4 text-center">{item.quantity}</span>
                <button onClick={() => updateCartQuantity(item.id, 1)} className="p-1 hover:bg-white rounded shadow-sm transition-all"><Plus size={14} /></button>
              </div>
            </div>
          ))
        )}
    </div>
  );

  return (
    <div className="flex h-[calc(100dvh-64px)] overflow-hidden bg-gray-50">
      
      {/* Left Sidebar - Navigation & Tables (Desktop Only) */}
      <div className="w-20 md:w-64 bg-white border-r border-gray-200 flex flex-col hidden md:flex">
        <div className="p-4 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Menu</h2>
          <button
            onClick={() => setActiveTab('menu')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl mb-2 transition-all ${activeTab === 'menu' ? 'bg-orange-50 text-orange-600 font-medium' : 'text-gray-600 hover:bg-gray-50'}`}
          >
            <ShoppingBag size={20} />
            <span className="hidden md:inline">Take Order</span>
          </button>
          <button
            onClick={() => { setActiveTab('active'); setEditingOrderId(null); setCart([]); setSelectedTable(''); }}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl mb-2 transition-all ${activeTab === 'active' ? 'bg-orange-50 text-orange-600 font-medium' : 'text-gray-600 hover:bg-gray-50'}`}
          >
            <Clock size={20} />
            <span className="hidden md:inline">Active Orders</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative">
        {/* Mobile Nav Tabs */}
        <div className="md:hidden flex bg-white border-b border-gray-200 shrink-0">
           <button onClick={() => setActiveTab('menu')} className={`flex-1 py-3 text-center text-sm font-medium ${activeTab === 'menu' ? 'text-orange-600 border-b-2 border-orange-600' : 'text-gray-500'}`}>Menu</button>
           <button onClick={() => setActiveTab('active')} className={`flex-1 py-3 text-center text-sm font-medium ${activeTab === 'active' ? 'text-orange-600 border-b-2 border-orange-600' : 'text-gray-500'}`}>Active</button>
        </div>

        {activeTab === 'menu' ? (
          <div className="flex-1 flex flex-col md:flex-row h-full overflow-hidden relative">
            {/* Menu Section */}
            <div className="flex-1 flex flex-col h-full overflow-hidden">
              {/* Mobile Filters Toggle (Compact Header) */}
              <div className="md:hidden p-3 bg-white border-b border-gray-200 flex gap-2 items-center shrink-0">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                    <input
                      type="text"
                      placeholder="Search..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-200 bg-gray-50 text-sm focus:ring-1 focus:ring-orange-500 outline-none"
                    />
                  </div>
                   <select
                    value={selectedTable}
                    onChange={(e) => setSelectedTable(e.target.value)}
                    disabled={!!editingOrderId}
                    className="w-24 px-2 py-2 text-sm rounded-lg border border-gray-200 bg-white focus:ring-1 focus:ring-orange-500 outline-none"
                  >
                    <option value="">Table</option>
                    {TABLES.map(t => (
                        <option key={t.id} value={t.name}>{t.name}</option>
                    ))}
                  </select>
                  <button 
                    onClick={() => setIsFiltersOpen(!isFiltersOpen)}
                    className={`p-2 rounded-lg border border-gray-200 ${isFiltersOpen ? 'bg-orange-50 text-orange-600 border-orange-200' : 'bg-white text-gray-500'}`}
                  >
                    <Filter size={18} />
                  </button>
              </div>

              {/* Filters Header */}
              <div className={`${isFiltersOpen ? 'block' : 'hidden'} md:block p-4 bg-white border-b border-gray-200 shrink-0 transition-all`}>
                  {editingOrderId && (
                  <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 px-4 py-2 rounded-lg mb-4 flex justify-between items-center text-sm">
                      <span className="font-medium">Editing {orders.find(o => o.id === editingOrderId)?.tableNumber}</span>
                      <button onClick={() => { setEditingOrderId(null); setSelectedTable(''); setCart([]); }} className="underline">Cancel</button>
                  </div>
                  )}
                  <div className="hidden md:flex flex-row gap-4 justify-between items-center mb-4">
                      <div className="relative w-96">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                          <input
                          type="text"
                          placeholder="Search menu..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-orange-500 outline-none transition-all"
                          />
                      </div>
                      <select
                          value={selectedTable}
                          onChange={(e) => setSelectedTable(e.target.value)}
                          disabled={!!editingOrderId}
                          className="px-4 py-2 rounded-lg border border-gray-200 bg-white focus:ring-2 focus:ring-orange-500 outline-none"
                      >
                          <option value="">Select Table</option>
                          {TABLES.map(t => (
                          <option key={t.id} value={t.name}>{t.name}</option>
                          ))}
                      </select>
                  </div>

                <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                  {categories.map(cat => (
                    <button
                      key={cat}
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${categoryFilter === cat ? 'bg-orange-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Grid */}
              <div className="flex-1 overflow-y-auto p-4 bg-gray-50 pb-24">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {filteredMenu.map(item => (
                    <div key={item.id} className={`bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow p-3 flex flex-col ${!item.available ? 'opacity-50 grayscale' : ''}`}>
                      <div className="flex gap-3 sm:block">
                         <div className="relative h-20 w-20 sm:h-32 sm:w-full rounded-lg overflow-hidden bg-gray-100 shrink-0">
                            <img src={item.image} alt={item.name} className="w-full h-full object-cover" loading="lazy" />
                            {!item.available && (
                                <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                                    <span className="text-white text-xs font-bold uppercase border border-white px-2 py-1 rounded">Out of Stock</span>
                                </div>
                            )}
                         </div>
                         <div className="flex-1 flex flex-col">
                             <h3 className="font-semibold text-gray-800 leading-tight mb-1">{item.name}</h3>
                             <p className="text-xs text-gray-500 line-clamp-2 mb-2 flex-1">{item.description}</p>
                             
                             <div className="flex justify-between items-center mt-auto">
                                <span className="font-bold text-gray-800">₹{item.price}</span>
                                <button
                                    onClick={() => addToCart(item)}
                                    disabled={!item.available}
                                    className="bg-orange-50 text-orange-600 p-2 rounded-lg hover:bg-orange-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <Plus size={18} />
                                </button>
                             </div>
                         </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Desktop Cart - Always Visible on Right */}
            <div className="hidden md:flex w-96 bg-white border-l border-gray-200 flex-col h-full shadow-xl z-20">
                <div className="p-4 border-b border-gray-100 bg-orange-50">
                    <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                    <ShoppingBag size={18} className="text-orange-600" />
                    Current Order
                    </h3>
                    {selectedTable && <p className="text-sm text-gray-600 mt-1">Table: {selectedTable}</p>}
                </div>

                <div className="flex-1 overflow-y-auto p-4">
                    {renderCartItems()}
                </div>

                <div className="p-4 border-t border-gray-200 bg-white">
                    <div className="flex justify-between items-center mb-4">
                    <span className="text-gray-600">Total</span>
                    <span className="text-xl font-bold text-gray-900">₹{cartTotal}</span>
                    </div>
                    <button
                    disabled={!selectedTable || cart.length === 0}
                    onClick={placeOrder}
                    className="w-full bg-orange-600 text-white py-3 rounded-xl font-semibold shadow-lg shadow-orange-200 hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                    {editingOrderId ? 'Update Order' : 'Place Order'}
                    </button>
                </div>
            </div>

            {/* Mobile Bottom Fixed Bar (When Cart has items) */}
            {!isCartOpen && cart.length > 0 && (
              <div className="md:hidden absolute bottom-0 left-0 right-0 z-30 bg-white border-t border-gray-200 p-3 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)]">
                 <button 
                   onClick={() => setIsCartOpen(true)}
                   className="w-full bg-orange-600 text-white px-4 py-3 rounded-xl flex justify-between items-center"
                 >
                    <div className="flex items-center gap-3">
                        <div className="bg-orange-700 px-2 py-1 rounded text-xs font-bold">{totalItems}</div>
                        <span className="font-bold">₹{cartTotal}</span>
                    </div>
                    <div className="flex items-center gap-1 font-medium text-sm">
                        View Order <ChevronUp size={18} />
                    </div>
                 </button>
              </div>
            )}

            {/* Mobile Full Screen Cart Overlay */}
            {isCartOpen && (
              <div className="md:hidden fixed inset-0 z-50 bg-white flex flex-col animate-in slide-in-from-bottom duration-300">
                  <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
                      <div>
                        <h2 className="font-bold text-lg text-gray-800">Current Order</h2>
                        {selectedTable ? (
                             <p className="text-sm text-green-600 font-medium">Table: {selectedTable}</p>
                        ) : (
                             <p className="text-sm text-red-500 font-medium">No Table Selected</p>
                        )}
                      </div>
                      <button onClick={() => setIsCartOpen(false)} className="p-2 bg-white rounded-full shadow-sm text-gray-500 border border-gray-100">
                          <X size={24} />
                      </button>
                  </div>
                  
                  <div className="flex-1 overflow-y-auto p-4">
                     {renderCartItems()}
                  </div>

                  <div className="p-4 border-t border-gray-200 bg-gray-50 pb-8 shrink-0">
                     <div className="flex justify-between items-center mb-4">
                        <span className="text-gray-600 font-medium">Total Amount</span>
                        <span className="text-2xl font-bold text-gray-900">₹{cartTotal}</span>
                     </div>
                     <button
                        disabled={!selectedTable || cart.length === 0}
                        onClick={placeOrder}
                        className="w-full bg-orange-600 text-white py-4 rounded-xl font-bold text-lg shadow-lg hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed"
                     >
                        {editingOrderId ? 'Update Order' : 'Place Order'}
                     </button>
                  </div>
              </div>
            )}

          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 bg-gray-50">
            <h2 className="text-xl font-bold text-gray-800 mb-4">Active Orders by {user.name}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {orders.map(order => (
                <div key={order.id} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                  <div className="p-3 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                    <div>
                      <h3 className="font-bold text-gray-800">{order.tableNumber}</h3>
                      <p className="text-xs text-gray-500">#{order.id.substr(0,4)}</p>
                    </div>
                    <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${
                      order.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                      order.status === 'cooking' ? 'bg-orange-100 text-orange-700' :
                      order.status === 'ready' ? 'bg-green-100 text-green-700' :
                      'bg-gray-100 text-gray-600'
                    }`}>
                      {order.status}
                    </span>
                  </div>
                  <div className="p-3">
                    <ul className="space-y-1 mb-3">
                      {order.items.map((item, idx) => (
                        <li key={idx} className="flex justify-between text-sm">
                          <span className="text-gray-700">{item.quantity}x {item.name}</span>
                          <span className="text-gray-400">₹{item.price * item.quantity}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="flex justify-between items-center pt-2 border-t border-gray-100">
                      <span className="font-bold text-gray-800 text-sm">₹{order.totalAmount}</span>
                      <div className="flex gap-2">
                        {order.status !== 'served' && (
                            <button
                                onClick={() => startEditOrder(order)}
                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                title="Edit"
                            >
                                <Edit2 size={16} />
                            </button>
                        )}
                        
                        {/* Print Bill Button */}
                        {(order.status === 'ready' || order.status === 'served') && (
                            <button
                                onClick={() => generateBill(order)}
                                className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors border border-gray-200"
                                title="Print Bill"
                            >
                                <Printer size={16} />
                            </button>
                        )}

                        {order.status === 'ready' && (
                          <button
                            onClick={() => supabaseService.updateOrder(order.id, { status: 'served' }).then(fetchOrders)}
                            className="bg-green-600 text-white px-3 py-1 rounded-lg text-xs font-medium hover:bg-green-700"
                          >
                            Mark Served
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {orders.length === 0 && (
                <div className="col-span-full text-center py-20 text-gray-400">
                  <Clock size={48} className="mx-auto mb-4 opacity-50" />
                  <p>No active orders for {user.name}.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};