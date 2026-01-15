import React, { useState } from 'react';
import { supabaseService } from '../services/supabaseService';
import { User } from '../types';
import { ChefHat, UtensilsCrossed, ArrowRight, ArrowLeft, User as UserIcon, Mail } from 'lucide-react';

interface AuthProps {
  onLogin: (user: User) => void;
}

export const Auth: React.FC<AuthProps> = ({ onLogin }) => {
  const [step, setStep] = useState<'role' | 'form'>('role');
  const [role, setRole] = useState<'server' | 'chef'>('server');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRoleSelect = (selectedRole: 'server' | 'chef') => {
      setRole(selectedRole);
      setStep('form');
      if (selectedRole === 'chef') {
          setEmail('chef@annapoorna.com'); 
          setName('Head Chef');
      } else {
          setEmail('');
          setName('');
      }
  };

  const handleBack = () => {
      setStep('role');
      setEmail('');
      setName('');
      setError(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setError(null);
    
    // Validation
    if (role === 'server' && !name.trim()) {
        alert("Please enter your name.");
        return;
    }

    setLoading(true);
    // Direct Login + DB Sync
    const { error } = await supabaseService.signIn(email.trim(), name.trim(), role);
    setLoading(false);
    
    if (error) {
        setError(error);
    }
    // Success is handled by the auth subscription in App.tsx
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[url('https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&q=80')] bg-cover bg-center relative">
      {/* Dark Overlay */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm"></div>

      <div className="relative z-10 w-full max-w-md p-6">
        <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl overflow-hidden border border-white/20">
            {/* Header Section */}
            <div className="bg-gradient-to-r from-orange-600 to-orange-500 p-8 text-center text-white relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-white/20 to-transparent"></div>
                <div className="relative z-10 flex flex-col items-center">
                    <div className="bg-white/20 p-3 rounded-2xl mb-3 backdrop-blur-sm shadow-inner border border-white/10">
                        <UtensilsCrossed className="w-10 h-10 text-white" />
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight">Annapoorna</h1>
                    <p className="text-orange-100 text-sm font-medium opacity-90">Restaurant Management System</p>
                </div>
            </div>

            <div className="p-8">
                {step === 'role' ? (
                    <div className="animate-in slide-in-from-left duration-300">
                        <h2 className="text-xl font-bold text-gray-800 mb-2 text-center">Welcome Back</h2>
                        <p className="text-gray-500 text-sm mb-6 text-center">Select your role to access the dashboard</p>
                        
                        <div className="grid gap-4">
                            <button
                                type="button"
                                onClick={() => handleRoleSelect('server')}
                                className="group relative p-4 rounded-xl border-2 border-gray-100 hover:border-orange-500 bg-white hover:bg-orange-50 transition-all duration-200 flex items-center gap-4 text-left shadow-sm hover:shadow-md"
                            >
                                <div className="p-3 bg-orange-100 text-orange-600 rounded-lg group-hover:bg-orange-600 group-hover:text-white transition-colors duration-200">
                                    <UtensilsCrossed size={24} />
                                </div>
                                <div>
                                    <h3 className="font-bold text-gray-800 group-hover:text-orange-700">Dining Server</h3>
                                    <p className="text-xs text-gray-500 group-hover:text-orange-600/70">Take orders & manage tables</p>
                                </div>
                                <ArrowRight className="ml-auto text-gray-300 group-hover:text-orange-500 transform group-hover:translate-x-1 transition-all" size={20} />
                            </button>

                            <button
                                type="button"
                                onClick={() => handleRoleSelect('chef')}
                                className="group relative p-4 rounded-xl border-2 border-gray-100 hover:border-red-500 bg-white hover:bg-red-50 transition-all duration-200 flex items-center gap-4 text-left shadow-sm hover:shadow-md"
                            >
                                <div className="p-3 bg-red-100 text-red-600 rounded-lg group-hover:bg-red-600 group-hover:text-white transition-colors duration-200">
                                    <ChefHat size={24} />
                                </div>
                                <div>
                                    <h3 className="font-bold text-gray-800 group-hover:text-red-700">Kitchen Chef</h3>
                                    <p className="text-xs text-gray-500 group-hover:text-red-600/70">View KDS & manage menu</p>
                                </div>
                                <ArrowRight className="ml-auto text-gray-300 group-hover:text-red-500 transform group-hover:translate-x-1 transition-all" size={20} />
                            </button>
                        </div>
                    </div>
                ) : (
                    <form onSubmit={handleLogin} className="animate-in slide-in-from-right duration-300">
                        <div className="flex items-center gap-2 mb-6">
                             <button
                                type="button"
                                onClick={handleBack}
                                className="p-2 -ml-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors"
                            >
                                <ArrowLeft size={20} />
                            </button>
                            <div>
                                <h2 className="text-xl font-bold text-gray-800">Login as {role === 'server' ? 'Server' : 'Chef'}</h2>
                                <p className="text-xs text-gray-500">Enter your details to continue</p>
                            </div>
                        </div>

                        <div className="space-y-4">
                            {role === 'server' && (
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 ml-1">Staff Name</label>
                                    <div className="relative group">
                                        <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-orange-500 transition-colors" size={18} />
                                        <input
                                            type="text"
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                            placeholder="e.g. Rahul"
                                            className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-orange-500 focus:border-transparent outline-none transition-all font-medium text-gray-800 placeholder:text-gray-400"
                                            required
                                        />
                                    </div>
                                </div>
                            )}
                            
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 ml-1">Email Address</label>
                                <div className="relative group">
                                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-orange-500 transition-colors" size={18} />
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="name@annapoorna.com"
                                        className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-orange-500 focus:border-transparent outline-none transition-all font-medium text-gray-800 placeholder:text-gray-400"
                                        required
                                    />
                                </div>
                            </div>
                        </div>

                        {error && (
                            <div className="mt-4 p-3 bg-red-50 text-red-600 text-xs font-medium rounded-lg border border-red-100 flex items-center gap-2">
                                <span className="w-1.5 h-1.5 bg-red-500 rounded-full shrink-0"></span>
                                {error}
                            </div>
                        )}
                        
                        <button
                            type="submit"
                            disabled={loading || !email || (role === 'server' && !name)}
                            className="w-full mt-6 bg-gray-900 text-white py-3.5 rounded-xl font-bold hover:bg-black transition-all transform active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed shadow-xl shadow-gray-200 flex items-center justify-center gap-2"
                        >
                            {loading ? (
                                <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                            ) : (
                                <>
                                    <span>Access Dashboard</span>
                                    <ArrowRight size={18} />
                                </>
                            )}
                        </button>
                    </form>
                )}
            </div>
            
            {/* Bottom Accent */}
            <div className="h-1.5 w-full bg-gradient-to-r from-orange-500 via-red-500 to-orange-500"></div>
        </div>
      </div>
    </div>
  );
};