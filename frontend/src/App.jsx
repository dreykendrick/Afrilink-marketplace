// src/AfriLinkMarketplace.jsx
import React, { useState, useEffect, createContext, useContext } from 'react';
import {
  ShoppingCart, TrendingUp, DollarSign, Package, Link2, CheckCircle, XCircle, Menu,
  Bell, Wallet, BarChart3, Settings, LogOut, Plus, Download, ArrowUpRight, Loader, MapPin,
  Phone, User, Truck, Store, Upload, Star, Filter
} from 'lucide-react';

// API base
const API_URL = 'http://localhost:5000/api';

const api = {
  request: async (endpoint, options = {}) => {
    const token = localStorage.getItem('token');
    const headers = {
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
    // don't set JSON header here if body is FormData (we handle that when needed)
    if (!(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    try {
      const res = await fetch(`${API_URL}${endpoint}`, { ...options, headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Request failed');
      return data;
    } catch (err) {
      console.error('API Error', err);
      throw err;
    }
  },

  // auth
  auth: {
    login: (credentials) => api.request('/auth/login', { method: 'POST', body: JSON.stringify(credentials) }),
    register: (userData) => api.request('/auth/register', { method: 'POST', body: JSON.stringify(userData) }),
    getMe: () => api.request('/auth/me'),
    sendOtp: (payload) => api.request('/auth/otp/send', { method: 'POST', body: JSON.stringify(payload) }),
    verifyOtp: (payload) => api.request('/auth/otp/verify', { method: 'POST', body: JSON.stringify(payload) }),
    updateProfile: (payload) => api.request('/auth/profile', { method: 'PATCH', body: JSON.stringify(payload) }),
  },

  // products
  products: {
    getAll: (params = {}) => {
      const q = new URLSearchParams(params).toString();
      return api.request(`/products${q ? `?${q}` : ''}`);
    },
    create: (data) => api.request('/products', { method: 'POST', body: JSON.stringify(data) }),
    toggleSponsor: (id) => api.request(`/products/${id}/sponsor`, { method: 'POST' }),
    getCategories: () => api.request('/products/categories'),
  },

  // uploads (multipart)
  upload: {
    image: async (file) => {
      const token = localStorage.getItem('token');
      const form = new FormData();
      form.append('file', file);
      try {
        const res = await fetch(`${API_URL}/uploads`, {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: form,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Upload failed');
        return data;
      } catch (err) {
        console.error('Upload error', err);
        throw err;
      }
    }
  },

  // orders
  orders: {
    createPublic: (data) => api.request('/orders/public', { method: 'POST', body: JSON.stringify(data) }),
  },

  // affiliate
  affiliate: {
    generateLink: (productId) => api.request(`/affiliate/link/${productId}`),
  },

  // verification
  verification: {
    submit: (formData) => {
      // formData is FormData
      const token = localStorage.getItem('token');
      return fetch(`${API_URL}/verification/submit`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      }).then(r => r.json()).then(data => {
        if (!data || data.error) throw new Error(data.message || 'Verification failed');
        return data;
      });
    }
  }
};

// Auth Context
const AuthContext = createContext();
const useAuth = () => useContext(AuthContext);

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      api.auth.getMe()
        .then(data => setUser(data.user))
        .catch(() => {
          localStorage.removeItem('token');
          setUser(null);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (credentials) => {
    try {
      const data = await api.auth.login(credentials);
      localStorage.setItem('token', data.token);
      setUser(data.user);
      return { success: true };
    } catch (error) {
      return { success: false, message: error.message };
    }
  };

  const register = async (userData) => {
    try {
      const data = await api.auth.register(userData);
      localStorage.setItem('token', data.token);
      setUser(data.user);
      return { success: true };
    } catch (error) {
      return { success: false, message: error.message };
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  const updateUser = (u) => setUser(u);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
};

// Main App
const AfriLinkMarketplace = () => {
  const [view, setView] = useState(() => (
    localStorage.getItem('afrilink_onboarded') ? 'landing' : 'welcome'
  ));
  const [onboardingRole, setOnboardingRole] = useState(null);
  const [notification, setNotification] = useState(null);

  const showNotification = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  return (
    <AuthProvider>
      <div className="min-h-screen bg-slate-900">
        {notification && (
          <div className={`fixed top-4 right-4 z-50 px-6 py-3 rounded-lg shadow-lg flex items-center space-x-2 ${
            notification.type === 'success' ? 'bg-green-500' : 'bg-red-500'
          } text-white`}>
            {notification.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
            <span>{notification.message}</span>
          </div>
        )}
        <AppContent
          view={view}
          setView={setView}
          showNotification={showNotification}
          onboardingRole={onboardingRole}
          setOnboardingRole={setOnboardingRole}
        />
      </div>
    </AuthProvider>
  );
};

// App content router
const AppContent = ({ view, setView, showNotification, onboardingRole, setOnboardingRole }) => {
  const { user, loading, isAuthenticated } = useAuth();
  const needsVendorProfile = user?.role === 'VENDOR' && (!user.businessName || !user.country || !user.city || !user.profileImageUrl || !user.aboutVendor);

  useEffect(() => {
    if (!loading && isAuthenticated && user) {
      if (needsVendorProfile && view !== 'vendor-profile') {
        setView('vendor-profile');
        return;
      }
      if (['landing', 'login', 'register', 'welcome', 'role-selection', 'register-flow'].includes(view)) {
        setView('dashboard');
      }
    }
  }, [isAuthenticated, loading, user, view, setView, needsVendorProfile]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader className="w-12 h-12 text-amber-500 animate-spin" />
      </div>
    );
  }

  if (view === 'welcome') return <WelcomeScreen setView={setView} />;
  if (view === 'role-selection') return <RoleSelectionScreen setView={setView} setOnboardingRole={setOnboardingRole} />;
  if (view === 'register-flow') return <RegistrationFlow setView={setView} showNotification={showNotification} role={onboardingRole} setOnboardingRole={setOnboardingRole} />;
  if (view === 'vendor-profile') return <VendorProfileSetup setView={setView} showNotification={showNotification} />;
  if (view === 'landing') return <LandingPage setView={setView} />;
  if (view === 'login') return <LoginPage setView={setView} showNotification={showNotification} />;
  if (view === 'register') return <RegisterPage setView={setView} />;
  if (view === 'dashboard') return <Dashboard setView={setView} showNotification={showNotification} />;
  if (view === 'marketplace') return <PublicMarketplace setView={setView} showNotification={showNotification} setOnboardingRole={setOnboardingRole} />;

  return null;
};

const WelcomeScreen = ({ setView }) => (
  <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center px-4">
    <div className="max-w-xl text-center bg-white/10 backdrop-blur-lg rounded-3xl p-10 border border-white/20 shadow-2xl transition-all duration-500">
      <div className="w-16 h-16 bg-gradient-to-br from-amber-500 to-orange-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
        <ShoppingCart className="w-8 h-8 text-white" />
      </div>
      <h1 className="text-3xl md:text-4xl font-bold text-white mb-4">
        Hi 👋 Welcome to AfriLink, Africa’s first homegrown affiliate marketplace.
      </h1>
      <p className="text-gray-300 mb-8 text-lg">Sell. Promote. Earn. powered by Africa.</p>
      <button
        onClick={() => {
          localStorage.setItem('afrilink_onboarded', 'true');
          setView('role-selection');
        }}
        className="w-full py-3 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-xl font-semibold hover:shadow-xl transition-all"
      >
        Continue
      </button>
    </div>
  </div>
);

const RoleSelectionScreen = ({ setView, setOnboardingRole }) => (
  <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center px-4 py-12">
    <div className="max-w-4xl w-full">
      <div className="text-center mb-10">
        <h2 className="text-3xl md:text-4xl font-bold text-white mb-3">Choose how you want to use AfriLink</h2>
        <p className="text-gray-300">Pick a role to tailor your onboarding experience.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { label: 'Join as Vendor', role: 'VENDOR', icon: Store, desc: 'Sell products and grow your brand.' },
          { label: 'Join as Affiliate', role: 'AFFILIATE', icon: TrendingUp, desc: 'Promote products and earn commissions.' },
          { label: 'Browse Marketplace', role: 'BROWSE', icon: ShoppingCart, desc: 'Explore products instantly.' }
        ].map((option) => (
          <button
            key={option.label}
            onClick={() => {
              if (option.role === 'BROWSE') {
                setView('marketplace');
              } else {
                setOnboardingRole(option.role);
                setView('register-flow');
              }
            }}
            className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-white/20 hover:border-amber-400 transition-all text-left flex flex-col gap-4 hover:-translate-y-1"
          >
            <div className="w-12 h-12 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl flex items-center justify-center">
              <option.icon className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="text-xl font-bold text-white">{option.label}</div>
              <p className="text-sm text-gray-300 mt-2">{option.desc}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  </div>
);

const RegistrationFlow = ({ setView, showNotification, role, setOnboardingRole }) => {
  const { register } = useAuth();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [otp, setOtp] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: role || 'AFFILIATE',
  });

  useEffect(() => {
    if (role) {
      setFormData((prev) => ({ ...prev, role }));
    }
  }, [role]);

  const handleEmailStep = (e) => {
    e.preventDefault();
    if (!formData.email || !formData.password) {
      return showNotification('Email and password are required', 'error');
    }
    setStep(2);
  };

  const handlePhoneStep = async (e) => {
    e.preventDefault();
    if (!formData.phone) {
      return showNotification('Phone number is required', 'error');
    }
    setLoading(true);
    try {
      await api.auth.sendOtp({ phone: formData.phone });
      setStep(3);
      showNotification('OTP sent to your phone');
    } catch (err) {
      showNotification(err.message || 'Failed to send OTP', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpStep = async (e) => {
    e.preventDefault();
    if (!otp) {
      return showNotification('Enter the OTP code', 'error');
    }
    setLoading(true);
    try {
      await api.auth.verifyOtp({ phone: formData.phone, code: otp });
      const result = await register({
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        password: formData.password,
        role: formData.role,
      });
      if (!result.success) {
        throw new Error(result.message || 'Registration failed');
      }
      showNotification('Phone verified. Welcome aboard!');
      const pendingProductId = localStorage.getItem('pendingAffiliateProductId');
      if (formData.role === 'VENDOR') {
        setView('vendor-profile');
      } else if (pendingProductId) {
        try {
          const res = await api.affiliate.generateLink(pendingProductId);
          const link = res.link || res.url || `http://example.com/product/${pendingProductId}?ref=demo`;
          await navigator.clipboard.writeText(link);
          showNotification('Affiliate link copied! Returning you to the product.');
        } catch (err) {
          showNotification('Account ready. Grab your affiliate link on the product card.', 'error');
        }
        localStorage.setItem('highlightProductId', pendingProductId);
        localStorage.removeItem('pendingAffiliateProductId');
        setView('marketplace');
      } else {
        setView('dashboard');
      }
    } catch (err) {
      showNotification(err.message || 'Verification failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white/10 backdrop-blur-lg rounded-2xl p-8 border border-white/20">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl flex items-center justify-center mx-auto mb-4">
            <Phone className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-2xl font-bold text-white">Create your {formData.role.toLowerCase()} account</h2>
          <p className="text-gray-300 text-sm mt-2">Step {step} of 3</p>
        </div>

        {step === 1 && (
          <form onSubmit={handleEmailStep} className="space-y-4">
            <input
              type="text"
              placeholder="Full name (optional)"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
            />
            <input
              type="email"
              placeholder="Email address"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
              required
            />
            <input
              type="password"
              placeholder="Create password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
              required
            />
            <button type="submit" className="w-full py-3 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-lg font-semibold">
              Continue
            </button>
            <button
              type="button"
              onClick={() => {
                setOnboardingRole(null);
                setView('role-selection');
              }}
              className="w-full py-3 bg-white/5 text-white rounded-lg font-semibold hover:bg-white/10 transition-all"
            >
              Back
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handlePhoneStep} className="space-y-4">
            <input
              type="tel"
              placeholder="Phone number (+255...)"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
              required
            />
            <button type="submit" disabled={loading} className="w-full py-3 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-lg font-semibold disabled:opacity-50">
              {loading ? <Loader className="w-5 h-5 animate-spin mx-auto" /> : 'Send OTP'}
            </button>
            <button type="button" onClick={() => setStep(1)} className="w-full py-3 bg-white/5 text-white rounded-lg font-semibold hover:bg-white/10 transition-all">
              Back
            </button>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={handleOtpStep} className="space-y-4">
            <input
              type="text"
              placeholder="Enter OTP code"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-amber-500 tracking-widest text-center"
              required
            />
            <button type="submit" disabled={loading} className="w-full py-3 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-lg font-semibold disabled:opacity-50">
              {loading ? <Loader className="w-5 h-5 animate-spin mx-auto" /> : 'Verify & Create Account'}
            </button>
            <button type="button" onClick={() => setStep(2)} className="w-full py-3 bg-white/5 text-white rounded-lg font-semibold hover:bg-white/10 transition-all">
              Back
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

const VendorProfileSetup = ({ setView, showNotification }) => {
  const { user, updateUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [profileForm, setProfileForm] = useState({
    businessName: user?.businessName || '',
    country: user?.country || '',
    city: user?.city || '',
    profileImageUrl: user?.profileImageUrl || '',
    aboutVendor: user?.aboutVendor || '',
  });
  const [logoFile, setLogoFile] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!profileForm.businessName || !profileForm.country || !profileForm.city || !profileForm.aboutVendor) {
      return showNotification('Please complete all required fields', 'error');
    }
    setLoading(true);
    try {
      let imageUrl = profileForm.profileImageUrl;
      if (logoFile) {
        const uploadRes = await api.upload.image(logoFile);
        imageUrl = uploadRes.imageUrl || uploadRes.url || '';
      }
      const res = await api.auth.updateProfile({ ...profileForm, profileImageUrl: imageUrl });
      updateUser(res.user);
      showNotification('Vendor profile updated');
      setView('dashboard');
    } catch (err) {
      showNotification(err.message || 'Failed to update profile', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center px-4 py-12">
      <div className="max-w-xl w-full bg-white/10 backdrop-blur-lg rounded-2xl p-8 border border-white/20">
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl flex items-center justify-center mx-auto mb-4">
            <Store className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-2xl font-bold text-white">Set up your vendor profile</h2>
          <p className="text-gray-300 text-sm mt-2">This info appears on your public vendor page.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            placeholder="Business / Brand name"
            value={profileForm.businessName}
            onChange={(e) => setProfileForm({ ...profileForm, businessName: e.target.value })}
            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white"
            required
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              placeholder="Country"
              value={profileForm.country}
              onChange={(e) => setProfileForm({ ...profileForm, country: e.target.value })}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white"
              required
            />
            <input
              type="text"
              placeholder="City"
              value={profileForm.city}
              onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white"
              required
            />
          </div>
          <textarea
            placeholder="About Vendor"
            value={profileForm.aboutVendor}
            onChange={(e) => setProfileForm({ ...profileForm, aboutVendor: e.target.value })}
            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white"
            rows={4}
            required
          />
          <div className="flex items-center gap-4">
            <label className="px-4 py-2 bg-white/5 rounded-md cursor-pointer flex items-center space-x-2 text-white">
              <Upload className="w-4 h-4" />
              <span className="text-sm">Upload Logo</span>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => setLogoFile(e.target.files?.[0] || null)} />
            </label>
            {profileForm.profileImageUrl && (
              <img src={profileForm.profileImageUrl} alt="Vendor logo" className="w-16 h-16 rounded-lg object-cover" />
            )}
            {logoFile && <span className="text-sm text-gray-300">{logoFile.name}</span>}
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setView('dashboard')} className="px-4 py-2 bg-white/5 rounded-md text-white">
              Skip for now
            </button>
            <button type="submit" disabled={loading} className="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-md">
              {loading ? <Loader className="w-4 h-4 animate-spin" /> : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Landing / other pages remain same-ish
const LandingPage = ({ setView }) => (
  <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
    <nav className="border-b border-white/10 bg-black/20 backdrop-blur-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gradient-to-br from-amber-500 to-orange-600 rounded-lg flex items-center justify-center">
              <ShoppingCart className="w-6 h-6 text-white" />
            </div>
            <span className="text-2xl font-bold text-white">AfriLink</span>
          </div>
          <div className="flex items-center space-x-4">
            <button onClick={() => setView('marketplace')} className="px-6 py-2 bg-white/10 text-white rounded-lg font-semibold hover:bg-white/20 transition-all">
              Browse Products
            </button>
            <button onClick={() => setView('login')} className="px-6 py-2 bg-white/10 text-white rounded-lg font-semibold hover:bg-white/20 transition-all">
              Login
            </button>
            <button onClick={() => setView('role-selection')} className="px-6 py-2 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-lg font-semibold hover:shadow-lg transition-all">
              Get Started
            </button>
          </div>
        </div>
      </div>
    </nav>

    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
      <div className="text-center">
        <h1 className="text-5xl md:text-7xl font-bold text-white mb-6">
          Tanzania's Premier
          <span className="block bg-gradient-to-r from-amber-400 to-orange-500 bg-clip-text text-transparent">
            Affiliate Marketplace
          </span>
        </h1>
        <p className="text-xl text-gray-300 mb-12 max-w-2xl mx-auto">
          Trusted platform with safe escrow payments. M-Pesa, Airtel Money & TigoPesa supported.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button onClick={() => setView('role-selection')} className="px-8 py-4 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-xl font-semibold hover:shadow-2xl transition-all flex items-center justify-center space-x-2">
            <Package className="w-5 h-5" />
            <span>Start Selling</span>
          </button>
          <button onClick={() => setView('marketplace')} className="px-8 py-4 bg-white/10 backdrop-blur-sm text-white rounded-xl font-semibold hover:bg-white/20 transition-all flex items-center justify-center space-x-2 border border-white/20">
            <ShoppingCart className="w-5 h-5" />
            <span>Shop Now</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-24">
        {[
          { icon: CheckCircle, title: 'Dual Confirmation', desc: 'Funds released only after vendor & buyer confirm delivery' },
          { icon: Truck, title: 'Flexible Delivery', desc: 'Choose delivery or pickup - vendor manages logistics' },
          { icon: Wallet, title: 'Mobile Money', desc: 'M-Pesa, Airtel Money & TigoPesa integrated' },
        ].map((feature, i) => (
          <div key={i} className="bg-white/5 backdrop-blur-lg rounded-2xl p-8 border border-white/10 hover:bg-white/10 transition-all">
            <div className="w-12 h-12 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl flex items-center justify-center mb-4">
              <feature.icon className="w-6 h-6 text-white" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">{feature.title}</h3>
            <p className="text-gray-400">{feature.desc}</p>
          </div>
        ))}
      </div>
    </div>
  </div>
);

// Login & Register pages unchanged (kept same UX)
const LoginPage = ({ setView, showNotification }) => {
  const { login } = useAuth();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const result = await login(formData);
    setLoading(false);
    if (result.success) {
      showNotification('Login successful!');
      setTimeout(() => setView('dashboard'), 500);
    } else {
      showNotification(result.message, 'error');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 border border-white/20">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl flex items-center justify-center mx-auto mb-4">
              <ShoppingCart className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-3xl font-bold text-white">Vendor / Affiliate Login</h2>
          </div>

          <div className="space-y-4">
            <input type="email" placeholder="Email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-amber-500" />
            <input type="password" placeholder="Password" value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-amber-500" />
            <button onClick={handleSubmit} disabled={loading} className="w-full py-3 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-lg font-semibold hover:shadow-lg transition-all disabled:opacity-50 flex items-center justify-center">
              {loading ? <Loader className="w-5 h-5 animate-spin" /> : 'Sign In'}
            </button>
            <button onClick={() => setView('landing')} className="w-full py-3 bg-white/5 text-white rounded-lg font-semibold hover:bg-white/10 transition-all">Back</button>
          </div>
        </div>
      </div>
    </div>
  );
};

const RegisterPage = ({ setView }) => {
  useEffect(() => {
    setView('role-selection');
  }, [setView]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center px-4">
      <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 border border-white/20 text-center">
        <h2 className="text-2xl font-bold text-white mb-3">Redirecting to onboarding...</h2>
        <p className="text-gray-300">We now guide you through a secure role-based signup.</p>
      </div>
    </div>
  );
};

// Dashboard with Vendor product management + Affiliate feed features
const Dashboard = ({ setView, showNotification }) => {
  const { user, logout, updateUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({ title: '', category: '', description: '', price: '', imageFile: null, imagePreview: null });
  const [filterCategory, setFilterCategory] = useState('ALL');
  const needsVendorProfile = user?.role === 'VENDOR' && (!user.businessName || !user.country || !user.city || !user.profileImageUrl || !user.aboutVendor);

  const formatCurrency = (amount) => `Tsh ${Number(amount).toLocaleString()}`;

  useEffect(() => {
    loadProducts();
    loadCategories();
    // eslint-disable-next-line
  }, [user]);

  const loadProducts = async () => {
    setLoading(true);
    try {
      if (user.role === 'VENDOR') {
        const data = await api.products.getAll({ vendorId: user.id });
        setProducts(data.products || []);
      } else {
        const data = await api.products.getAll({ status: 'APPROVED' });
        setProducts(data.products || []);
      }
    } catch (err) {
      showNotification(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = async () => {
    try {
      const data = await api.products.getCategories();
      if (data && Array.isArray(data.categories)) {
        setCategories(['ALL', ...data.categories]);
      } else {
        // fallback: derive categories from products
        const cats = Array.from(new Set((products || []).map(p => p.category).filter(Boolean)));
        setCategories(['ALL', ...cats]);
      }
    } catch (err) {
      console.warn('categories endpoint missing, deriving categories from products');
      const cats = Array.from(new Set((products || []).map(p => p.category).filter(Boolean)));
      setCategories(['ALL', ...cats]);
    }
  };

  // Add Product handling
  const handleImageSelect = (file) => {
    if (!file) return;
    const preview = URL.createObjectURL(file);
    setAddForm({ ...addForm, imageFile: file, imagePreview: preview });
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();
    if (!addForm.title || !addForm.category || !addForm.price) {
      return showNotification('Please fill required fields', 'error');
    }
    setLoading(true);
    try {
      let imageUrl = '';
      if (addForm.imageFile) {
        const uploadRes = await api.upload.image(addForm.imageFile);
        imageUrl = uploadRes.imageUrl || uploadRes.url || '';
      }
      const payload = {
        title: addForm.title,
        category: addForm.category,
        description: addForm.description,
        price: Number(addForm.price),
        imageUrl,
      };
      await api.products.create(payload);
      showNotification('Product added successfully');
      setShowAddModal(false);
      setAddForm({ title: '', category: '', description: '', price: '', imageFile: null, imagePreview: null });
      loadProducts();
    } catch (err) {
      showNotification(err.message || 'Failed to add product', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Sponsor product
  const toggleSponsor = async (productId) => {
    try {
      await api.products.toggleSponsor(productId);
      showNotification('Sponsor status updated');
      loadProducts();
    } catch (err) {
      showNotification(err.message || 'Sponsor failed', 'error');
    }
  };

  // Filtered products for affiliates
  const filteredProducts = products
    .filter(p => filterCategory === 'ALL' ? true : (p.category === filterCategory))
    .sort((a, b) => {
      // sponsored products first
      if (a.isSponsored && !b.isSponsored) return -1;
      if (!a.isSponsored && b.isSponsored) return 1;
      return 0;
    });

  // Verification submission
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [verifyForm, setVerifyForm] = useState({ idNumber: '', idFile: null, businessFile: null });

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append('idNumber', verifyForm.idNumber);
    if (verifyForm.idFile) fd.append('idFile', verifyForm.idFile);
    if (verifyForm.businessFile) fd.append('businessFile', verifyForm.businessFile);
    try {
      await api.verification.submit(fd);
      showNotification('Verification submitted. Await approval.');
      setShowVerifyModal(false);
    } catch (err) {
      showNotification(err.message || 'Verification failed', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-slate-900">
      <nav className="bg-slate-800 border-b border-slate-700">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gradient-to-br from-amber-500 to-orange-600 rounded-lg flex items-center justify-center">
                <ShoppingCart className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-white">AfriLink</span>
            </div>
            <div className="flex items-center space-x-4">
              <button onClick={() => setShowVerifyModal(true)} className="px-3 py-2 bg-white/5 rounded-md text-white flex items-center space-x-2">
                <Star className="w-4 h-4" />
                <span className="text-sm">Verify</span>
              </button>
              <button onClick={() => { logout(); setView('landing'); }} className="text-gray-400 hover:text-white">
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-3xl font-bold text-white mb-4">Welcome, {user?.name}!</h1>
        <p className="text-gray-400 mb-6">Role: <span className="capitalize">{user?.role}</span> {user?.verificationStatus === 'approved' && <span className="ml-3 inline-flex items-center bg-green-600 text-white text-xs px-2 py-1 rounded">Verified</span>}</p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          <div className="bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl p-6 text-white">
            <DollarSign className="w-8 h-8 mb-4" />
            <div className="text-3xl font-bold mb-1">{formatCurrency(user?.walletBalance || 0)}</div>
            <div className="text-sm opacity-90">Wallet Balance</div>
          </div>

          <div className="bg-gradient-to-br from-blue-500 to-cyan-600 rounded-2xl p-6 text-white">
            <Package className="w-8 h-8 mb-4" />
            <div className="text-3xl font-bold mb-1">{products.length}</div>
            <div className="text-sm opacity-90">{user.role === 'VENDOR' ? 'Products' : 'Available'}</div>
          </div>

          <div className="bg-gradient-to-br from-purple-500 to-pink-600 rounded-2xl p-6 text-white">
            <BarChart3 className="w-8 h-8 mb-4" />
            <div className="text-3xl font-bold mb-1">0</div>
            <div className="text-sm opacity-90">Total Sales</div>
          </div>
        </div>

        {needsVendorProfile && (
          <div className="bg-amber-500/10 border border-amber-400/30 rounded-2xl p-6 mb-6 text-white flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold">Complete your vendor profile</h3>
              <p className="text-sm text-amber-100/80">Add your brand details to build trust and boost conversions.</p>
            </div>
            <button onClick={() => setView('vendor-profile')} className="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-lg font-semibold">
              Finish setup
            </button>
          </div>
        )}

        {/* vendor section */}
        {user.role === 'VENDOR' ? (
          <>
            <div className="bg-slate-800 rounded-2xl border border-slate-700 p-6 mb-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-white">Your Products</h2>
                <button onClick={() => setShowAddModal(true)} className="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-lg font-semibold flex items-center space-x-2">
                  <Plus className="w-4 h-4" />
                  <span>Add Product</span>
                </button>
              </div>

              {loading ? (
                <div className="flex justify-center py-8"><Loader className="w-10 h-10 text-amber-500 animate-spin" /></div>
              ) : products.length === 0 ? (
                <div className="text-center py-8 text-gray-400">No products yet — add your first product</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {products.map(p => (
                    <div key={p.id} className="bg-slate-700/50 rounded-xl p-4 flex items-start justify-between border border-slate-600">
                      <div className="flex items-start space-x-4">
                        <img src={p.imageUrl} alt={p.title} className="w-20 h-20 rounded-lg object-cover" />
                        <div>
                          <div className="font-semibold text-white">{p.title}</div>
                          <div className="text-sm text-gray-400">{p.category}</div>
                          <div className="text-sm text-gray-300 mt-2">{p.description}</div>
                        </div>
                      </div>
                      <div className="text-right space-y-2">
                        <div className="font-bold text-amber-400">{formatCurrency(p.price)}</div>
                        <div className="flex items-center justify-end space-x-2">
                          <button onClick={() => toggleSponsor(p.id)} className={`px-3 py-1 rounded-md text-sm ${p.isSponsored ? 'bg-amber-500 text-white' : 'bg-white/5 text-white'}`}>
                            {p.isSponsored ? 'Sponsored' : 'Sponsor'}
                          </button>
                          <button className="px-3 py-1 rounded-md bg-white/5 text-white">Edit</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add Product Modal */}
            {showAddModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                <div className="bg-slate-800 rounded-2xl w-full max-w-2xl p-6">
                  <h3 className="text-xl font-bold text-white mb-4">Add Product</h3>
                  <form onSubmit={handleAddProduct} className="space-y-4">
                    <input type="text" placeholder="Product Title" value={addForm.title} onChange={(e) => setAddForm({ ...addForm, title: e.target.value })} className="w-full px-4 py-3 bg-white/5 rounded-lg text-white" />
                    <div className="flex gap-2">
                      <input type="text" placeholder="Category / Niche" value={addForm.category} onChange={(e) => setAddForm({ ...addForm, category: e.target.value })} className="flex-1 px-4 py-3 bg-white/5 rounded-lg text-white" />
                      <input type="number" placeholder="Price (Tsh)" value={addForm.price} onChange={(e) => setAddForm({ ...addForm, price: e.target.value })} className="w-40 px-4 py-3 bg-white/5 rounded-lg text-white" />
                    </div>
                    <textarea placeholder="Short description" value={addForm.description} onChange={(e) => setAddForm({ ...addForm, description: e.target.value })} className="w-full px-4 py-3 bg-white/5 rounded-lg text-white" rows={3} />
                    <div>
                      <label className="inline-block mb-2 text-sm text-gray-300">Product Image</label>
                      <div className="flex items-center gap-4">
                        <label className="px-4 py-2 bg-white/5 rounded-md cursor-pointer flex items-center space-x-2">
                          <Upload className="w-4 h-4" />
                          <span className="text-sm">Choose file</span>
                          <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageSelect(e.target.files?.[0])} />
                        </label>
                        {addForm.imagePreview && <img src={addForm.imagePreview} alt="preview" className="w-20 h-20 rounded-lg object-cover" />}
                      </div>
                    </div>

                    <div className="flex justify-end items-center space-x-3">
                      <button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 bg-white/5 rounded-md text-white">Cancel</button>
                      <button type="submit" disabled={loading} className="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-md">
                        {loading ? <Loader className="w-4 h-4 animate-spin" /> : 'Add Product'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </>
        ) : (
          // Affiliate view
          <>
            <div className="bg-slate-800 rounded-2xl border border-slate-700 p-6 mb-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-white">Products to Promote</h2>
                <div className="flex items-center gap-3">
                  <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="bg-white/5 text-white px-3 py-2 rounded-md">
                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <button onClick={() => { loadProducts(); showNotification('Refreshed'); }} className="px-3 py-2 bg-white/5 rounded-md text-white">Refresh</button>
                </div>
              </div>

              {loading ? (
                <div className="flex justify-center py-8"><Loader className="w-10 h-10 text-amber-500 animate-spin" /></div>
              ) : products.length === 0 ? (
                <div className="text-center py-8 text-gray-400">No products available</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredProducts.map(p => (
                    <div key={p.id} className="bg-slate-700/50 rounded-xl p-4 border border-slate-600 hover:border-amber-500">
                      <img src={p.imageUrl} alt={p.title} className="w-full h-40 object-cover rounded-md mb-3" />
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-bold text-white">{p.title}</div>
                          <div className="text-sm text-gray-400">{p.category}</div>
                          <div className="text-sm text-gray-300 mt-2">{p.description}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-amber-400">{formatCurrency(p.price)}</div>
                          <div className="text-xs text-green-300 mt-1">Earn: {formatCurrency(Number(p.price) * (p.commission || 0) / 100)}</div>
                        </div>
                      </div>

                      <div className="mt-3 flex gap-2">
                        <button onClick={async () => {
                          try {
                            const res = await api.affiliate.generateLink(p.id);
                            navigator.clipboard.writeText(res.link || res.url || `http://example.com/product/${p.id}?ref=demo`);
                            showNotification('Affiliate link copied!');
                          } catch (err) {
                            showNotification('Failed to generate link', 'error');
                          }
                        }} className="flex-1 px-3 py-2 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-md">Generate Link</button>

                        {p.isSponsored && <div className="px-3 py-2 bg-amber-600 text-white rounded-md flex items-center space-x-2"><Star className="w-4 h-4" /><span className="text-sm">Sponsored</span></div>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* Verification Modal */}
        {showVerifyModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <div className="bg-slate-800 rounded-2xl w-full max-w-xl p-6">
              <h3 className="text-xl font-bold text-white mb-4">Submit Verification</h3>
              <form onSubmit={handleVerifySubmit} className="space-y-4">
                <input type="text" placeholder="ID Number" value={verifyForm.idNumber} onChange={(e) => setVerifyForm({ ...verifyForm, idNumber: e.target.value })} className="w-full px-4 py-3 bg-white/5 rounded-lg text-white" />
                <div>
                  <label className="text-sm text-gray-300 mb-2 inline-block">ID Photo</label>
                  <div className="flex items-center gap-3">
                    <label className="px-4 py-2 bg-white/5 rounded-md cursor-pointer">
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => setVerifyForm({ ...verifyForm, idFile: e.target.files?.[0] })} />
                      <span className="text-sm">Upload ID</span>
                    </label>
                    <label className="px-4 py-2 bg-white/5 rounded-md cursor-pointer">
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => setVerifyForm({ ...verifyForm, businessFile: e.target.files?.[0] })} />
                      <span className="text-sm">Upload Business Cert (optional)</span>
                    </label>
                  </div>
                </div>

                <div className="flex justify-end gap-3">
                  <button type="button" onClick={() => setShowVerifyModal(false)} className="px-4 py-2 bg-white/5 rounded-md text-white">Cancel</button>
                  <button type="submit" className="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-md">Submit</button>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

// Public marketplace — with buy-now checkout modal and receipt generation
const PublicMarketplace = ({ setView, showNotification, setOnboardingRole }) => {
  const { isAuthenticated, user } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checkoutProduct, setCheckoutProduct] = useState(null);
  const [checkoutForm, setCheckoutForm] = useState({ name: '', phone: '', location: '', deliveryMethod: 'DELIVERY' });
  const [receipt, setReceipt] = useState(null);
  const [highlightProductId, setHighlightProductId] = useState(null);

  useEffect(() => { loadProducts(); }, []);

  useEffect(() => {
    const highlightId = localStorage.getItem('highlightProductId');
    if (highlightId) {
      setHighlightProductId(highlightId);
      const timeout = setTimeout(() => {
        localStorage.removeItem('highlightProductId');
        setHighlightProductId(null);
      }, 4000);
      return () => clearTimeout(timeout);
    }
    return undefined;
  }, []);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const data = await api.products.getAll({ status: 'APPROVED' });
      setProducts(data.products || []);
    } catch (err) {
      showNotification(err.message || 'Failed to load', 'error');
    } finally {
      setLoading(false);
    }
  };

  const openCheckout = (product) => {
    setCheckoutProduct(product);
    setCheckoutForm({ name: '', phone: '', location: '', deliveryMethod: 'DELIVERY' });
    setReceipt(null);
  };

  const handleGrabLink = async (productId) => {
    if (!isAuthenticated) {
      localStorage.setItem('pendingAffiliateProductId', productId);
      setOnboardingRole('AFFILIATE');
      setView('register-flow');
      showNotification('Create an affiliate account to grab links.');
      return;
    }
    if (user.role !== 'AFFILIATE') {
      showNotification('Affiliate access required to grab links.', 'error');
      return;
    }
    try {
      const res = await api.affiliate.generateLink(productId);
      const link = res.link || res.url || `http://example.com/product/${productId}?ref=demo`;
      await navigator.clipboard.writeText(link);
      setHighlightProductId(productId);
      showNotification('Affiliate link copied!');
    } catch (err) {
      showNotification('Failed to generate link', 'error');
    }
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (!checkoutForm.name || !checkoutForm.phone) {
      return showNotification('Please fill name and phone', 'error');
    }
    try {
      const payload = {
        productId: checkoutProduct.id,
        vendorId: checkoutProduct.vendorId,
        affiliateId: checkoutProduct.affiliateId || null,
        customerName: checkoutForm.name,
        customerPhone: checkoutForm.phone,
        location: checkoutForm.location,
        deliveryMethod: checkoutForm.deliveryMethod,
      };
      const res = await api.orders.createPublic(payload);
      showNotification('Order placed. Await vendor contact.');
      // Create a simple receipt object to show
      setReceipt({
        orderId: res.orderId || res.id || `ORD-${Date.now()}`,
        productTitle: checkoutProduct.title,
        vendorName: checkoutProduct.vendorName || 'Vendor',
        customerName: checkoutForm.name,
        phone: checkoutForm.phone,
        location: checkoutForm.location,
        total: checkoutProduct.price,
        status: 'Pending Delivery',
        timestamp: new Date().toISOString(),
      });
      // close checkout product but show receipt
      setCheckoutProduct(null);
    } catch (err) {
      showNotification(err.message || 'Checkout failed', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-slate-900">
      <nav className="bg-slate-800 border-b border-slate-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gradient-to-br from-amber-500 to-orange-600 rounded-lg flex items-center justify-center">
                <ShoppingCart className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-white">AfriLink Marketplace</span>
            </div>
            <button onClick={() => setView('landing')} className="px-6 py-2 bg-white/10 text-white rounded-lg font-semibold hover:bg-white/20">
              Back to Home
            </button>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <div className="flex justify-center py-20"><Loader className="w-12 h-12 text-amber-500 animate-spin" /></div>
        ) : products.length === 0 ? (
          <div className="text-center py-20">
            <Package className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-400">No products available yet</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {products.map(product => (
              <div key={product.id} className={`bg-slate-800 rounded-2xl overflow-hidden border transition-all ${highlightProductId === product.id ? 'border-amber-400 shadow-lg shadow-amber-500/20' : 'border-slate-700 hover:border-amber-500'}`}>
                <img src={product.imageUrl} alt={product.title} className="w-full h-48 object-cover" />
                <div className="p-6">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="text-lg font-bold text-white mb-1">{product.title}</h3>
                      <div className="text-sm text-gray-400">{product.description}</div>
                    </div>
                    {product.isSponsored && <div className="ml-4 px-2 py-1 bg-amber-600 text-white rounded">Sponsored</div>}
                  </div>
                  <div className="flex items-center justify-between mt-4">
                    <div className="text-2xl font-bold text-amber-400">Tsh {Number(product.price).toLocaleString()}</div>
                    <div className="text-sm text-green-300 font-semibold">
                      Earn: Tsh {Math.round(Number(product.price) * ((product.commissionPercent || 0) / 100)).toLocaleString()}
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-3">
                    <button onClick={() => handleGrabLink(product.id)} className="w-full py-3 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-lg font-semibold hover:shadow-lg">
                      Grab Link
                    </button>
                    <button onClick={() => openCheckout(product)} className="w-full py-3 bg-white/10 text-white rounded-lg font-semibold hover:bg-white/20">
                      Buy Now
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Checkout modal */}
        {checkoutProduct && (
          <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
            <div className="bg-slate-800 rounded-2xl w-full max-w-xl p-6">
              <h3 className="text-xl font-bold text-white mb-4">Checkout — {checkoutProduct.title}</h3>
              <form onSubmit={handleCheckout} className="space-y-3">
                <input className="w-full px-4 py-3 bg-white/5 rounded-lg text-white" placeholder="Full name" value={checkoutForm.name} onChange={(e) => setCheckoutForm({ ...checkoutForm, name: e.target.value })} />
                <input className="w-full px-4 py-3 bg-white/5 rounded-lg text-white" placeholder="Phone" value={checkoutForm.phone} onChange={(e) => setCheckoutForm({ ...checkoutForm, phone: e.target.value })} />
                <input className="w-full px-4 py-3 bg-white/5 rounded-lg text-white" placeholder="Location (district/street)" value={checkoutForm.location} onChange={(e) => setCheckoutForm({ ...checkoutForm, location: e.target.value })} />
                <select value={checkoutForm.deliveryMethod} onChange={(e) => setCheckoutForm({ ...checkoutForm, deliveryMethod: e.target.value })} className="w-full px-4 py-3 bg-white/5 rounded-lg text-white">
                  <option value="DELIVERY">Delivery</option>
                  <option value="PICKUP">Pickup from Shop</option>
                </select>

                <div className="flex justify-end gap-3">
                  <button type="button" onClick={() => setCheckoutProduct(null)} className="px-4 py-2 bg-white/5 rounded-md text-white">Cancel</button>
                  <button type="submit" className="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-md">Place Order</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Receipt modal */}
        {receipt && (
          <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
            <div className="bg-slate-800 rounded-2xl w-full max-w-md p-6">
              <h3 className="text-xl font-bold text-white mb-4">Receipt</h3>
              <div className="text-white space-y-2">
                <div><strong>Order:</strong> {receipt.orderId}</div>
                <div><strong>Product:</strong> {receipt.productTitle}</div>
                <div><strong>Vendor:</strong> {receipt.vendorName}</div>
                <div><strong>Buyer:</strong> {receipt.customerName}</div>
                <div><strong>Phone:</strong> {receipt.phone}</div>
                <div><strong>Location:</strong> {receipt.location}</div>
                <div><strong>Total:</strong> Tsh {Number(receipt.total).toLocaleString()}</div>
                <div><strong>Status:</strong> {receipt.status}</div>
                <div className="text-sm text-gray-400">Time: {new Date(receipt.timestamp).toLocaleString()}</div>
              </div>

              <div className="mt-4 flex justify-between">
                <button onClick={() => setReceipt(null)} className="px-4 py-2 bg-white/5 rounded-md text-white">Close</button>
                <a href="#" onClick={(e) => { e.preventDefault(); window.print(); }} className="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-md">Print</a>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default AfriLinkMarketplace;
