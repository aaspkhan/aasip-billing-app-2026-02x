import React, { useState, useEffect } from 'react';
import { supabaseService } from './services/supabaseService';
import { User } from './types';
import { Auth } from './components/Auth';
import { ServerView } from './components/ServerView';
import { ChefView } from './components/ChefView';
import { SalesView } from './components/SalesView';
import { LogOut, BarChart3, Utensils, ChefHat, AlertTriangle, Database, Lock, X, ArrowRight } from 'lucide-react';

const SQL_SETUP_SCRIPT = `
-- 1. Create Tables (If they don't exist)
create table if not exists users (
  email text primary key,
  name text,
  role text,
  last_login timestamptz default now()
);

create table if not exists orders (
  id uuid default gen_random_uuid() primary key,
  table_number text,
  server_name text,
  server_email text, -- Ensure column exists in new table
  items jsonb,
  status text,
  total_amount numeric,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists menu_items (
  id uuid default gen_random_uuid() primary key,
  name text,
  category text,
  price numeric,
  image text,
  description text,
  available boolean default true,
  created_at timestamptz default now()
);

-- 2. Migrate Existing Tables (Add 'server_email' if missing)
do $$
begin
  if not exists (select 1 from information_schema.columns where table_name = 'orders' and column_name = 'server_email') then
    alter table orders add column server_email text;
  end if;
end $$;

-- 3. Enable Row Level Security (RLS)
alter table users enable row level security;
alter table orders enable row level security;
alter table menu_items enable row level security;

-- 4. Create Access Policies (Drop existing first to prevent errors)
drop policy if exists "Public access" on users;
create policy "Public access" on users for all using (true);

drop policy if exists "Public access" on orders;
create policy "Public access" on orders for all using (true);

drop policy if exists "Public access" on menu_items;
create policy "Public access" on menu_items for all using (true);`;

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<'main' | 'sales'>('main');
  const [dbReady, setDbReady] = useState<boolean | null>(null); // null = checking, false = error, true = ok
  
  // Sales Auth State
  const [isSalesAuthOpen, setIsSalesAuthOpen] = useState(false);
  const [salesPassword, setSalesPassword] = useState('');
  const [salesAuthError, setSalesAuthError] = useState(false);

  useEffect(() => {
    // Check DB health
    const checkDb = async () => {
        const isReady = await supabaseService.checkConnection();
        setDbReady(isReady);
    };
    checkDb();

    // Subscribe to Auth State
    const { data: { subscription } } = supabaseService.onAuthStateChange((currentUser) => {
        setUser(currentUser);
    });

    return () => {
        subscription.unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    await supabaseService.signOut();
    setView('main');
  };

  const handleSalesClick = () => {
      if (view === 'sales') {
          setView('main');
      } else {
          setIsSalesAuthOpen(true);
          setSalesPassword('');
          setSalesAuthError(false);
      }
  };

  const verifySalesPassword = (e: React.FormEvent) => {
      e.preventDefault();
      if (salesPassword === '123') {
          setView('sales');
          setIsSalesAuthOpen(false);
      } else {
          setSalesAuthError(true);
      }
  };

  // 1. Show Loading while checking DB
  if (dbReady === null) {
      return (
          <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600 mb-4"></div>
              <p className="text-gray-500 font-medium">Connecting to system...</p>
          </div>
      );
  }

  // 2. Show Database Setup Screen if Table Missing
  if (dbReady === false) {
      return (
        <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
            <div className="bg-white p-8 rounded-2xl shadow-xl max-w-2xl w-full border border-red-100">
            <div className="flex items-center gap-3 text-red-600 mb-4 bg-red-50 p-4 rounded-xl">
                <AlertTriangle size={32} />
                <h1 className="text-2xl font-bold">Database Update Required</h1>
            </div>
            <p className="text-gray-600 mb-6 text-lg">
                Your database schema is outdated or missing required tables (like 'server_email' column or 'users' table).
            </p>
            <p className="text-gray-500 mb-4 text-sm">
                Please copy the SQL script below and run it in your <strong>Supabase SQL Editor</strong> to fix the database schema.
            </p>
            
            <div className="bg-gray-900 rounded-lg p-4 mb-8 relative group shadow-inner">
                <div className="absolute top-0 left-0 w-full h-8 bg-gray-800 rounded-t-lg flex items-center px-4">
                     <span className="text-xs text-gray-400 font-mono">SQL Query</span>
                </div>
                <pre className="text-green-400 font-mono text-sm overflow-x-auto whitespace-pre-wrap pt-8 max-h-64 overflow-y-auto">
                    {SQL_SETUP_SCRIPT}
                </pre>
                <button 
                onClick={() => {
                    navigator.clipboard.writeText(SQL_SETUP_SCRIPT);
                    alert("SQL copied to clipboard!");
                }}
                className="absolute top-2 right-2 bg-white/10 hover:bg-white/20 text-white px-3 py-1 rounded text-xs transition-colors border border-white/20"
                >
                Copy SQL
                </button>
            </div>

            <div className="flex gap-4">
                <button 
                    onClick={() => window.location.reload()}
                    className="flex-1 bg-orange-600 text-white py-3 rounded-xl font-semibold hover:bg-orange-700 transition-colors shadow-lg shadow-orange-200"
                >
                    I've Run the Script (Reload App)
                </button>
                <a 
                   href="https://supabase.com/dashboard/project/_/sql" 
                   target="_blank"
                   rel="noreferrer"
                   className="px-6 py-3 bg-white border border-gray-300 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-colors flex items-center gap-2"
                >
                   <Database size={18} />
                   Open Supabase
                </a>
            </div>
            </div>
        </div>
      );
  }

  // 3. Show Auth if not logged in
  if (!user) {
    // onLogin prop is redundant now as we use auth listener, but kept for type compatibility if needed
    return <Auth onLogin={() => {}} />;
  }

  // 4. Main App
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Sales Auth Modal */}
      {isSalesAuthOpen && (
          <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-2xl animate-in fade-in zoom-in duration-200">
                  <div className="flex justify-between items-center mb-6">
                      <h3 className="font-bold text-lg text-gray-800 flex items-center gap-2">
                          <Lock size={20} className="text-orange-600" />
                          Manager Access
                      </h3>
                      <button onClick={() => setIsSalesAuthOpen(false)} className="text-gray-400 hover:text-gray-600">
                          <X size={20} />
                      </button>
                  </div>
                  <form onSubmit={verifySalesPassword}>
                      <div className="mb-4">
                          <label className="block text-sm font-medium text-gray-700 mb-1">Enter Password</label>
                          <input 
                              type="password" 
                              className={`w-full p-3 rounded-lg border ${salesAuthError ? 'border-red-500 bg-red-50' : 'border-gray-300'} focus:ring-2 focus:ring-orange-500 outline-none`}
                              placeholder="••••••"
                              autoFocus
                              value={salesPassword}
                              onChange={(e) => setSalesPassword(e.target.value)}
                          />
                          {salesAuthError && <p className="text-xs text-red-500 mt-1">Incorrect password</p>}
                      </div>
                      <button type="submit" className="w-full bg-orange-600 text-white py-2.5 rounded-lg font-semibold hover:bg-orange-700 flex items-center justify-center gap-2">
                          Access Dashboard <ArrowRight size={16} />
                      </button>
                  </form>
              </div>
          </div>
      )}

      {/* Top Navigation Bar */}
      <header className="bg-white border-b border-gray-200 h-16 px-4 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="bg-orange-600 p-2 rounded-lg text-white">
            {user.role === 'chef' ? <ChefHat size={20} /> : <Utensils size={20} />}
          </div>
          <h1 className="font-bold text-gray-800 hidden sm:block">Annapoorna Restaurant</h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden md:flex flex-col items-end">
            <span className="text-sm font-semibold text-gray-800">{user.name}</span>
            <span className="text-xs text-gray-500 uppercase">{user.role}</span>
          </div>
          
          <div className="h-8 w-px bg-gray-200 mx-2 hidden md:block"></div>

          {user.role === 'server' && (
             <button
                onClick={handleSalesClick}
                className={`p-2 rounded-lg transition-colors ${view === 'sales' ? 'bg-orange-100 text-orange-600' : 'text-gray-500 hover:bg-gray-100'}`}
                title="Sales Report"
             >
                <BarChart3 size={20} />
             </button>
          )}

          <button
            onClick={handleLogout}
            className="p-2 text-gray-500 hover:bg-red-50 hover:text-red-600 rounded-lg transition-colors"
            title="Sign Out"
          >
            <LogOut size={20} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden relative">
        {view === 'sales' ? (
            <SalesView onBack={() => setView('main')} />
        ) : (
            user.role === 'chef' ? <ChefView user={user} /> : <ServerView user={user} />
        )}
      </main>
    </div>
  );
};

export default App;