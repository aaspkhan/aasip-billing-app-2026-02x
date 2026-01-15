import { createClient, SupabaseClient, User as SupabaseUser } from '@supabase/supabase-js';
import { Order, User, MenuItem, OrderItem } from '../types';
import { MENU_ITEMS } from '../constants';

// Supabase Configuration
const SUPABASE_URL = 'https://tvugrnpfqsrdlugxgqkt.supabase.co';
// Note: This key appears to be invalid/placeholder. The app will fallback to offline mode if connection fails.
const SUPABASE_KEY = 'sb_publishable_Dx5TaB8iQbGOxUn6BHeAgg_PUuwQIQF';
const STORAGE_KEY = 'annapoorna_user';
const LOCAL_ORDERS_KEY = 'annapoorna_local_orders';

class SupabaseService {
  private client: SupabaseClient;
  private currentUser: User | null = null;
  private authListeners: ((user: User | null) => void)[] = [];
  private offlineMode = false;

  constructor() {
    this.client = createClient(SUPABASE_URL, SUPABASE_KEY);
    
    // Load user from local storage (Simulated Session)
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            this.currentUser = JSON.parse(stored);
        }
    } catch (e) {
        console.error("Failed to load user from storage", e);
    }
  }

  // --- Mappers ---

  private mapFromDb(row: any): Order {
    return {
      id: row.id,
      tableNumber: row.table_number,
      serverName: row.server_name,
      serverEmail: row.server_email,
      items: row.items,
      status: row.status,
      totalAmount: row.total_amount,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapToDb(order: Partial<Order>): any {
    const dbObj: any = {};
    if (order.tableNumber !== undefined) dbObj.table_number = order.tableNumber;
    if (order.serverName !== undefined) dbObj.server_name = order.serverName;
    if (order.serverEmail !== undefined) dbObj.server_email = order.serverEmail;
    if (order.items !== undefined) dbObj.items = order.items;
    if (order.status !== undefined) dbObj.status = order.status;
    if (order.totalAmount !== undefined) dbObj.total_amount = order.totalAmount;
    if (order.createdAt !== undefined) dbObj.created_at = order.createdAt;
    if (order.updatedAt !== undefined) dbObj.updated_at = order.updatedAt;
    return dbObj;
  }

  // --- Local Storage Helpers (Offline Mode) ---
  
  private getLocalOrders(): Order[] {
      try {
          const stored = localStorage.getItem(LOCAL_ORDERS_KEY);
          return stored ? JSON.parse(stored) : [];
      } catch (e) {
          return [];
      }
  }

  private saveLocalOrders(orders: Order[]) {
      localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(orders));
  }

  // --- Authentication (Direct Login + DB Sync) ---

  async signIn(email: string, name?: string, role: string = 'server'): Promise<{ error: string | null }> {
    const finalRole = role as 'server' | 'chef';
    let finalName = name || (role === 'chef' ? 'Head Chef' : 'Staff Member');
    finalName = finalName.trim();

    // 1. Sync User to Database (Skip if offline)
    if (!this.offlineMode) {
        try {
            // Check if user exists first
            const { data: existingUser, error: fetchError } = await this.client
                .from('users')
                .select('name, role')
                .eq('email', email)
                .single();

            if (existingUser) {
                // User exists: Validate Name (Case insensitive comparison)
                const dbName = existingUser.name?.trim().toLowerCase();
                const inputName = finalName.toLowerCase();

                if (dbName && dbName !== inputName) {
                    return { error: "Your name is wrong." };
                }

                // Name matches, update last login
                await this.client.from('users').update({ 
                    last_login: new Date().toISOString() 
                }).eq('email', email);

            } else {
                // New User: Create record
                const { error: insertError } = await this.client.from('users').insert({
                    email: email,
                    name: finalName,
                    role: finalRole,
                    last_login: new Date().toISOString()
                });

                if (insertError) {
                    console.warn("User DB creation failed:", insertError.message);
                    return { error: "Could not create user account. Please try again." };
                }
            }
        } catch (e) {
            console.warn("User DB write failed (likely offline)", e);
            // If we are strictly online, we should maybe return error, 
            // but for now we fall through to local session for robustness.
        }
    }

    // 2. Create Local Session
    const newUser: User = {
        id: email, // Use email as ID
        email,
        name: finalName,
        role: finalRole
    };

    this.currentUser = newUser;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newUser));
    this.notifyListeners();

    return { error: null };
  }

  async signOut(): Promise<void> {
    this.currentUser = null;
    localStorage.removeItem(STORAGE_KEY);
    this.notifyListeners();
  }

  async getCurrentUser(): Promise<User | null> {
    return this.currentUser;
  }

  onAuthStateChange(callback: (user: User | null) => void) {
      this.authListeners.push(callback);
      // Immediately call with current state
      callback(this.currentUser);
      
      return {
          data: {
              subscription: {
                  unsubscribe: () => {
                      this.authListeners = this.authListeners.filter(cb => cb !== callback);
                  }
              }
          }
      };
  }

  private notifyListeners() {
      this.authListeners.forEach(cb => cb(this.currentUser));
  }

  // --- System Health Check ---
  
  async checkConnection(): Promise<boolean> {
    try {
        const { error } = await this.client
            .from('orders')
            .select('server_email')
            .limit(1);

        if (error) {
            // Check if it's a schema error (Table/Column missing)
            // PGRST301: Relation does not exist
            // 42P01: Undefined table
            // 42703: Undefined column
            if (error.code === '42P01' || error.code === '42703' || error.message.includes('does not exist')) {
                console.error("Health Check Failed (Schema Mismatch):", error.message);
                return false; // Return false to trigger SQL Setup Screen
            }
            
            // For Auth errors, Network errors ("Load failed"), or other issues:
            // Switch to Offline Mode and return TRUE to allow app usage.
            console.warn("Supabase connection failed. Switching to Offline Mode.", error.message);
            this.offlineMode = true;
            return true;
        }
        
        return true;
    } catch (err) {
        // This catches "TypeError: Load failed" which happens on network blocks or bad URLs
        console.warn("Supabase connection crashed. Switching to Offline Mode.", err);
        this.offlineMode = true;
        return true;
    }
  }

  // --- Data Methods ---

  async getMenuItems(): Promise<MenuItem[]> {
    if (this.offlineMode) {
        // In offline mode, just return hardcoded items + any locally saved ones (not implemented for menu yet)
        return MENU_ITEMS;
    }

    try {
        const { data, error } = await this.client.from('menu_items').select('*');
        if (error) {
            if (!error.message.includes('not found')) console.error('Error fetching menu items:', error);
            return MENU_ITEMS; 
        }
        if (data && data.length === 0) {
            await this.seedMenuItems();
            return MENU_ITEMS;
        }
        return data as MenuItem[];
    } catch (err) {
        console.error("Failed to fetch menu items", err);
        return MENU_ITEMS;
    }
  }

  async seedMenuItems() {
    if (this.offlineMode) return;
    try {
        const itemsToInsert = MENU_ITEMS.map(item => {
            const { id, ...rest } = item;
            return rest;
        });
        await this.client.from('menu_items').insert(itemsToInsert);
    } catch (e) {
        console.error("Seeding failed", e);
    }
  }

  async addMenuItem(item: Omit<MenuItem, 'id'>): Promise<MenuItem | null> {
      if (this.offlineMode) return null; // Read-only menu in offline mode for now
      
      const { data, error } = await this.client.from('menu_items').insert(item).select().single();
      return error ? null : data;
  }

  async updateMenuItem(id: string, updates: Partial<MenuItem>): Promise<MenuItem | null> {
      if (this.offlineMode) return null;

      const { data, error } = await this.client.from('menu_items').update(updates).eq('id', id).select().single();
      return error ? null : data;
  }

  async deleteMenuItem(id: string): Promise<boolean> {
      if (this.offlineMode) return false;
      const { error } = await this.client.from('menu_items').delete().eq('id', id);
      return !error;
  }

  async getOrders(statusFilter?: string[], emailFilter?: string): Promise<Order[]> {
    if (this.offlineMode) {
        let orders = this.getLocalOrders();
        if (statusFilter?.length) {
            orders = orders.filter(o => statusFilter.includes(o.status));
        }
        if (emailFilter) {
            orders = orders.filter(o => o.serverEmail === emailFilter);
        }
        return orders.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }

    try {
      let query = this.client.from('orders').select('*');
      if (statusFilter?.length) query = query.in('status', statusFilter);
      if (emailFilter) query = query.eq('server_email', emailFilter);

      const { data, error } = await query;
      if (error) {
        console.error('Supabase getOrders error:', error.message);
        return [];
      }
      return (data || []).map(this.mapFromDb);
    } catch (err) {
      console.error('Unexpected error fetching orders:', err);
      return [];
    }
  }

  async createOrder(order: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>): Promise<Order> {
    if (this.offlineMode) {
        const now = new Date().toISOString();
        const newOrder: Order = {
            id: Math.random().toString(36).substr(2, 9),
            ...order,
            createdAt: now,
            updatedAt: now
        };
        const orders = this.getLocalOrders();
        orders.push(newOrder);
        this.saveLocalOrders(orders);
        return newOrder;
    }

    try {
        const now = new Date().toISOString();
        const dbPayload = this.mapToDb({ ...order, createdAt: now, updatedAt: now });
        const { data, error } = await this.client.from('orders').insert(dbPayload).select().single();
        if (error) throw new Error(error.message);
        return this.mapFromDb(data);
    } catch (err) {
        console.error("Failed to create order", err);
        throw err;
    }
  }

  async updateOrder(orderId: string, updates: Partial<Order>): Promise<Order | null> {
    if (this.offlineMode) {
        const orders = this.getLocalOrders();
        const index = orders.findIndex(o => o.id === orderId);
        if (index === -1) return null;

        const updatedOrder = { 
            ...orders[index], 
            ...updates, 
            updatedAt: new Date().toISOString() 
        };
        
        if (updates.items) {
             updatedOrder.totalAmount = updates.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        }
        
        orders[index] = updatedOrder;
        this.saveLocalOrders(orders);
        return updatedOrder;
    }

    try {
        const dbUpdates = this.mapToDb({ ...updates, updatedAt: new Date().toISOString() });
        if (updates.items) {
          dbUpdates.total_amount = updates.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        }
        const { data, error } = await this.client.from('orders').update(dbUpdates).eq('id', orderId).select().single();
        return error ? null : this.mapFromDb(data);
    } catch (err) {
        console.error("Failed to update order", err);
        return null;
    }
  }

  async getDailySales(dateStr: string): Promise<Order[]> {
    if (this.offlineMode) {
        const orders = this.getLocalOrders();
        return orders.filter(o => 
            o.status === 'served' && 
            o.createdAt.startsWith(dateStr)
        );
    }

    try {
        const start = `${dateStr}T00:00:00`;
        const end = `${dateStr}T23:59:59.999`;
        const { data, error } = await this.client
          .from('orders')
          .select('*')
          .eq('status', 'served')
          .gte('created_at', start)
          .lte('created_at', end);
        if (error) {
          console.error('Supabase getDailySales error:', error);
          return [];
        }
        return (data || []).map(this.mapFromDb);
    } catch (err) {
        console.error("Failed to get sales", err);
        return [];
    }
  }
}

export const supabaseService = new SupabaseService();