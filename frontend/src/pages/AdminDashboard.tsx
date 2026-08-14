import React, { useState, useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import { DashboardLayout } from "../components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { Pagination } from "../components/ui/Pagination";
import { Input } from "../components/ui/Input";
import { Users, CreditCard, Package, Check, X } from "lucide-react";

export function AdminDashboard() {
  return (
    <DashboardLayout isAdmin={true}>
      <Routes>
        <Route path="/" element={<Overview />} />
        <Route path="/packages" element={<Packages />} />
        <Route path="/transactions" element={<Transactions />} />
        <Route path="/users" element={<UserManagement />} />
        <Route path="/settings" element={<SettingsView />} />
      </Routes>
    </DashboardLayout>
  );
}

function Overview() {
  const [data, setData] = useState({
    totalUsers: 0,
    activeSubscriptions: 0,
    pendingPayments: 0,
    recentActivity: [] as any[]
  });
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    try {
      const res = await fetch('/api/admin/dashboard/stats', {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      const result = await res.json();
      if (result.success && result.data) {
        setData(result.data);
      }
    } catch (err) {
      console.error("Failed to fetch admin stats", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    // Auto refresh every 15 seconds
    const interval = setInterval(fetchStats, 15000);
    return () => clearInterval(interval);
  }, []);

  const stats = [
    { title: "Total Users", value: data.totalUsers.toLocaleString(), icon: Users },
    { title: "Active Subscriptions", value: data.activeSubscriptions.toLocaleString(), icon: Package },
    { title: "Pending Payments", value: data.pendingPayments.toLocaleString(), icon: CreditCard },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white tracking-tight">Dashboard Overview</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {stats.map((stat) => (
          <Card key={stat.title}>
            <CardContent className="p-6 flex items-center space-x-4">
              <div className="p-3 bg-brand/10 rounded-full">
                <stat.icon className="h-6 w-6 text-brand" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-400">{stat.title}</p>
                <p className="text-2xl font-bold text-white">
                  {loading ? "..." : stat.value}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Activity (Transactions)</CardTitle>
        </CardHeader>
        <CardContent>
          {loading && data.recentActivity.length === 0 ? (
            <div className="text-gray-400 text-sm py-8 text-center">Loading...</div>
          ) : data.recentActivity.length === 0 ? (
            <div className="text-gray-400 text-sm py-8 text-center border border-dashed border-dark-border rounded-lg">
              No recent activity to show.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-dark-border text-sm text-gray-400">
                    <th className="pb-3 font-medium">User</th>
                    <th className="pb-3 font-medium">Package</th>
                    <th className="pb-3 font-medium">Amount</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 font-medium text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dark-border">
                  {data.recentActivity.map((tx: any) => (
                    <tr key={tx.id}>
                      <td className="py-3 text-sm text-white">
                        {tx.user?.companyName || tx.user?.email || 'Unknown'}
                      </td>
                      <td className="py-3 text-sm text-gray-300">{tx.package?.name}</td>
                      <td className="py-3 text-sm text-gray-300">Rp {Number(tx.amount).toLocaleString()}</td>
                      <td className="py-3 text-sm">
                        <Badge variant={tx.status === 'APPROVED' ? 'success' : tx.status === 'REJECTED' ? 'danger' : 'warning'}>
                          {tx.status}
                        </Badge>
                      </td>
                      <td className="py-3 text-sm text-gray-400 text-right">
                        {new Date(tx.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Packages() {
  const [packages, setPackages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    priceMonthly: "",
    messageLimit: "",
    deviceLimit: "1",
    featureMediaAttachment: false,
    isAddon: false
  });

  const openCreate = () => {
    setIsEditing(false);
    setEditId(null);
    setFormData({ name: "", priceMonthly: "", messageLimit: "", deviceLimit: "1", featureMediaAttachment: false, isAddon: false });
    setShowForm(true);
  };

  const openEdit = (pkg: any) => {
    setIsEditing(true);
    setEditId(pkg.id);
    setFormData({
      name: pkg.name,
      priceMonthly: pkg.priceMonthly.toString(),
      messageLimit: pkg.messageLimit.toString(),
      deviceLimit: pkg.deviceLimit.toString(),
      featureMediaAttachment: pkg.featureMediaAttachment,
      isAddon: pkg.isAddon
    });
    setShowForm(true);
  };

  const fetchPackages = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/packages", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      const data = await res.json();
      if (data.success) setPackages(data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPackages();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = isEditing ? `/api/admin/packages/${editId}` : "/api/admin/packages";
      const method = isEditing ? "PUT" : "POST";
      await fetch(url, {
        method,
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}` 
        },
        body: JSON.stringify({
          ...formData,
          priceMonthly: parseFloat(formData.priceMonthly),
          messageLimit: parseInt(formData.messageLimit, 10),
          deviceLimit: parseInt(formData.deviceLimit, 10),
          isAddon: formData.isAddon
        })
      });
      setShowForm(false);
      setFormData({ name: "", priceMonthly: "", messageLimit: "", deviceLimit: "1", featureMediaAttachment: false, isAddon: false });
      fetchPackages();
    } catch (err) {
      console.error(err);
    }
  };

  const toggleStatus = async (pkg: any) => {
    try {
      await fetch(`/api/admin/packages/${pkg.id}`, {
        method: "PUT",
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}` 
        },
        body: JSON.stringify({ ...pkg, isActive: !pkg.isActive })
      });
      fetchPackages();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-white tracking-tight">Packages (Plan Manager)</h1>
        <Button onClick={() => showForm ? setShowForm(false) : openCreate()}>
          {showForm ? "Cancel" : "Add Package"}
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>{isEditing ? "Edit Package" : "Add New Package"}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Package Name</label>
                  <Input required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="e.g. Pro Plan" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Monthly Price (Rp)</label>
                  <Input type="number" required value={formData.priceMonthly} onChange={e => setFormData({...formData, priceMonthly: e.target.value})} placeholder="e.g. 150000" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Message Limit</label>
                  <Input type="number" required value={formData.messageLimit} onChange={e => setFormData({...formData, messageLimit: e.target.value})} placeholder="e.g. 1000" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Device Limit</label>
                  <Input type="number" required value={formData.deviceLimit} onChange={e => setFormData({...formData, deviceLimit: e.target.value})} min="0" placeholder="e.g. 1" />
                </div>
              </div>
              <div className="flex space-x-6 py-2">
                <label className="flex items-center space-x-2 text-sm text-gray-300 cursor-pointer">
                  <input type="checkbox" className="rounded bg-dark-bg border-dark-border text-brand focus:ring-brand/20" checked={formData.featureMediaAttachment} onChange={e => setFormData({...formData, featureMediaAttachment: e.target.checked})} />
                  <span>Media Attachments</span>
                </label>
                <label className="flex items-center space-x-2 text-sm text-gray-300 cursor-pointer">
                  <input type="checkbox" className="rounded bg-dark-bg border-dark-border text-brand focus:ring-brand/20" checked={formData.isAddon} onChange={e => setFormData({...formData, isAddon: e.target.checked})} />
                  <span>Is Add-on?</span>
                </label>
              </div>
              <Button type="submit" variant="primary">Save Package</Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <table className="min-w-full divide-y divide-dark-border">
            <thead className="bg-dark-surface">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Price/Mo</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Limit</th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-400 uppercase tracking-wider">Features</th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-400 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-400 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-dark-bg divide-y divide-dark-border">
              {loading ? (
                <tr><td colSpan={6} className="px-6 py-4 text-center text-sm text-gray-400">Loading...</td></tr>
              ) : packages.length === 0 ? (
                <tr><td colSpan={6} className="px-6 py-4 text-center text-sm text-gray-400">No packages found.</td></tr>
              ) : (
                packages.map(pkg => (
                  <tr key={pkg.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-white font-medium">{pkg.name}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">Rp {Number(pkg.priceMonthly).toLocaleString()}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">{pkg.messageLimit}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-center">
                      <div className="flex justify-center space-x-2">
                        {pkg.featureMediaAttachment && <Badge variant="default" className="text-xs">Media</Badge>}
                        {pkg.deviceLimit > 1 && <Badge variant="default" className="text-xs">{pkg.deviceLimit} Devices</Badge>}
                        {!pkg.featureMediaAttachment && pkg.deviceLimit <= 1 && <span className="text-gray-500">-</span>}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-center">
                      {pkg.isAddon ? <Badge variant="warning" className="text-xs">Add-on</Badge> : <Badge variant="default" className="text-xs">Main Plan</Badge>}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-center">
                      <Badge variant={pkg.isActive ? "success" : "default"}>{pkg.isActive ? "Active" : "Inactive"}</Badge>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(pkg)} className="mr-2">Edit</Button>
                      <Button variant="outline" size="sm" onClick={() => toggleStatus(pkg)}>
                        {pkg.isActive ? "Deactivate" : "Activate"}
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

function Transactions() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/transactions", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      const result = await res.json();
      if (result.success) setTransactions(result.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  const handleAction = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    if (!window.confirm(`Are you sure you want to ${status.toLowerCase()} this transaction?`)) return;
    try {
      const res = await fetch(`/api/admin/transactions/${id}/approve`, {
        method: "PUT",
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}` 
        },
        body: JSON.stringify({ status })
      });
      const result = await res.json();
      if (result.success) {
        fetchTransactions();
      } else {
        alert(result.message);
      }
    } catch (err) {
      console.error(err);
      alert("An error occurred");
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white tracking-tight">Payment Approvals</h1>
      <Card>
        <CardContent className="p-0">
          <table className="min-w-full divide-y divide-dark-border">
            <thead className="bg-dark-surface">
               <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Date</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">User</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Package</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Proof</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-400 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-dark-bg divide-y divide-dark-border">
              {loading ? (
                <tr><td colSpan={7} className="px-6 py-4 text-center text-sm text-gray-400">Loading...</td></tr>
              ) : transactions.length === 0 ? (
                <tr><td colSpan={7} className="px-6 py-4 text-center text-sm text-gray-400">No pending transactions.</td></tr>
              ) : (
                transactions.map(tx => (
                  <tr key={tx.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-400">{new Date(tx.createdAt).toLocaleDateString()}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-white">{tx.user?.companyName || tx.user?.email}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">{tx.package?.name}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">Rp {Number(tx.amount).toLocaleString()}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      {tx.proofImageUrl ? (
                        <a href={tx.proofImageUrl} target="_blank" rel="noreferrer" className="text-brand hover:underline">View</a>
                      ) : <span className="text-gray-500">-</span>}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <Badge variant={tx.status === 'APPROVED' ? 'success' : tx.status === 'REJECTED' ? 'danger' : 'warning'}>
                        {tx.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      {tx.status === 'PENDING' && (
                        <>
                          <Button variant="outline" size="sm" className="mr-2 border-red-500/20 text-red-400 hover:bg-red-500/10" onClick={() => handleAction(tx.id, 'REJECTED')}>Reject</Button>
                          <Button size="sm" variant="primary" onClick={() => handleAction(tx.id, 'APPROVED')}>Approve</Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

function UserManagement() {
  const [users, setUsers] = useState<any[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  
  const [showForm, setShowForm] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    companyName: "",
    email: "",
    password: "",
    role: "USER"
  });

  const [packageFormData, setPackageFormData] = useState({
    packageId: "",
    currentPeriodEnd: ""
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [uRes, pRes] = await Promise.all([
        fetch("/api/admin/users", { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }),
        fetch("/api/admin/packages", { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } })
      ]);
      const uData = await uRes.json();
      const pData = await pRes.json();
      if (uData.success) setUsers(uData.data);
      if (pData.success) setPackages(pData.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openCreate = () => {
    setIsEditing(false);
    setEditId(null);
    setFormData({ companyName: "", email: "", password: "", role: "USER" });
    setPackageFormData({ packageId: "", currentPeriodEnd: "" });
    setShowForm(true);
  };

  const openEdit = (user: any) => {
    setIsEditing(true);
    setEditId(user.id);
    setFormData({ 
      companyName: user.companyName || "", 
      email: user.email || "", 
      password: "", 
      role: user.role 
    });
    
    const activeSub = user.subscriptions?.find((s:any) => s.status === 'ACTIVE');
    if (activeSub) {
      const date = new Date(activeSub.currentPeriodEnd);
      setPackageFormData({ 
        packageId: activeSub.packageId, 
        currentPeriodEnd: date.toISOString().split('T')[0] 
      });
    } else {
      setPackageFormData({ packageId: "", currentPeriodEnd: "" });
    }
    
    setShowForm(true);
  };

  const handleSubmitUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = isEditing ? `/api/admin/users/${editId}` : "/api/admin/users";
      const method = isEditing ? "PUT" : "POST";
      
      const payload: any = { ...formData };
      if (isEditing && !payload.password) delete payload.password;

      await fetch(url, {
        method,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` },
        body: JSON.stringify(payload)
      });
      
      if (isEditing) {
        await fetch(`/api/admin/users/${editId}/package`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` },
          body: JSON.stringify(packageFormData)
        });
      }
      
      setShowForm(false);
      fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteUser = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this user? This action cannot be undone.")) return;
    try {
      await fetch(`/api/admin/users/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const filteredUsers = users.filter(u => 
    (u.email || "").toLowerCase().includes(searchQuery.toLowerCase()) || 
    (u.companyName || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-white tracking-tight">Users</h1>
        <div className="flex items-center space-x-4">
          <Input 
            placeholder="Search users..." 
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-64"
          />
          <Button onClick={() => showForm ? setShowForm(false) : openCreate()} className="whitespace-nowrap">
            {showForm ? "Cancel" : "Add User"}
          </Button>
        </div>
      </div>
      
      {showForm && (
        <Card>
          <CardHeader><CardTitle>{isEditing ? "Edit User" : "Add New User"}</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmitUser} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Company / Name</label>
                  <Input value={formData.companyName} onChange={e => setFormData({...formData, companyName: e.target.value})} placeholder="Acme Corp" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Email</label>
                  <Input type="email" required value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} placeholder="user@example.com" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Password {isEditing && "(Leave blank to keep current)"}</label>
                  <Input type="password" required={!isEditing} value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} placeholder="***" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Role</label>
                  <select className="w-full bg-dark-bg border border-dark-border rounded-md px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-brand" value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})}>
                    <option value="USER">User</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </div>
              </div>

              {isEditing && (
                <>
                  <hr className="border-dark-border my-4" />
                  <h3 className="text-lg font-medium text-white mb-2">Subscription Package</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-1">Select Package</label>
                      <select className="w-full bg-dark-bg border border-dark-border rounded-md px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-brand" value={packageFormData.packageId} onChange={e => setPackageFormData({...packageFormData, packageId: e.target.value})}>
                        <option value="">No Active Package</option>
                        {packages.filter(p => !p.isAddon).map(p => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </div>
                    {packageFormData.packageId && (
                      <div>
                        <label className="block text-sm font-medium text-gray-300 mb-1">Expiry Date</label>
                        <Input type="date" required value={packageFormData.currentPeriodEnd} onChange={e => setPackageFormData({...packageFormData, currentPeriodEnd: e.target.value})} />
                      </div>
                    )}
                  </div>
                </>
              )}
              
              <div className="pt-2">
                <Button type="submit" variant="primary">Save User</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <table className="min-w-full divide-y divide-dark-border">
            <thead className="bg-dark-surface">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">User</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Email</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Package</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-400 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-dark-bg divide-y divide-dark-border">
              {loading ? (
                <tr><td colSpan={5} className="px-6 py-4 text-center text-sm text-gray-400">Loading...</td></tr>
              ) : filteredUsers.length === 0 ? (
                <tr><td colSpan={5} className="px-6 py-4 text-center text-sm text-gray-400">No users found.</td></tr>
              ) : (
                filteredUsers.map(user => {
                  const activeSub = user.subscriptions?.find((s:any) => s.status === 'ACTIVE');
                  return (
                    <tr key={user.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-white font-medium">{user.companyName || 'No Name'} <Badge variant="default" className="ml-2 text-[10px]">{user.role}</Badge></td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">{user.email}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">{activeSub ? activeSub.package.name : '-'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <Badge variant={activeSub ? "success" : "warning"}>{activeSub ? "Active" : "No Sub"}</Badge>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(user)}>Edit</Button>
                        <Button variant="ghost" size="sm" className="text-red-400 hover:text-red-300 ml-2" onClick={() => handleDeleteUser(user.id)}>Delete</Button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

function SettingsView() {
  const [settings, setSettings] = useState<any>({
    APP_NAME: "WA Notif",
    PAYMENT_BANK_ACCOUNT: "BCA - 1234567890",
    PAYMENT_BANK_NAME: "PT WA Notif",
    ADMIN_PHONE_NUMBER: "",
    SYSTEM_WHATSAPP_SESSION_ID: "",
    NOTIF_WELCOME_TEMPLATE: "Welcome to {app_name} {name}!",
    NOTIF_ORDER_TEMPLATE: "Hi {name}, your order for {package} (Rp {amount}) has been received.",
    NOTIF_ADMIN_NEW_USER: "New user registered: {name} ({email}) - {phone}",
    NOTIF_ADMIN_NEW_ORDER: "New order: {name} bought {package} (Rp {amount}). Phone: {phone}",
    SEO_TITLE: "SaaS WhatsApp Notif",
    SEO_DESCRIPTION: "Platform terbaik untuk manajemen WhatsApp Notifikasi.",
    SEO_KEYWORDS: "whatsapp, notifikasi, saas",
    PAYMENT_METHOD_MANUAL: "true",
    PAYMENT_METHOD_DUITKU: "false",
    DUITKU_MERCHANT_CODE: "",
    DUITKU_API_KEY: "",
    DUITKU_ENVIRONMENT: "production"
  });
  
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [faviconFile, setFaviconFile] = useState<File | null>(null);
  const [ogImageFile, setOgImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [backupLoading, setBackupLoading] = useState(false);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [dbBackupFile, setDbBackupFile] = useState<File | null>(null);
  const [activeTab, setActiveTab] = useState<'branding' | 'payment' | 'data' | 'notifications' | 'seo'>('branding');
  const [adminSessions, setAdminSessions] = useState<any[]>([]);

  const handleBackup = async () => {
    setBackupLoading(true);
    try {
      const res = await fetch('/api/admin/backup', {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `database-backup-${new Date().toISOString().split('T')[0]}.sql`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
      } else {
        alert('Backup failed');
      }
    } catch (err) {
      alert('Backup failed');
    } finally {
      setBackupLoading(false);
    }
  };

  const handleRestore = async () => {
    if (!dbBackupFile) return alert('Please select a backup file first');
    if (!window.confirm('Are you sure you want to restore the database? This will overwrite all existing data and cannot be undone!')) return;
    
    setRestoreLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', dbBackupFile);
      const res = await fetch('/api/admin/restore', {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        alert('Database restored successfully');
        setDbBackupFile(null);
      } else {
        alert(data.message || 'Restore failed');
      }
    } catch (err) {
      alert('Restore failed');
    } finally {
      setRestoreLoading(false);
    }
  };

  useEffect(() => {
    fetch('/api/admin/settings', {
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
    })
    .then(r => r.json())
    .then(data => {
      if (data.success && data.data) {
        setSettings((prev: any) => ({ ...prev, ...data.data }));
      }
    });

    fetch('/api/sessions', {
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
    })
    .then(r => r.json())
    .then(data => {
      if (data.success && data.sessions) {
        setAdminSessions(data.sessions);
      }
    });
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      let finalSettings: any = { ...settings };
      
      const uploadFile = async (file: File) => {
        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch('/api/admin/settings/upload', {
          method: 'POST',
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
          body: formData
        });
        const data = await res.json();
        if (data.success) return data.url;
        return null;
      };

      if (logoFile) {
        const logoUrl = await uploadFile(logoFile);
        if (logoUrl) finalSettings.LOGO_URL = logoUrl;
      }
      if (faviconFile) {
        const faviconUrl = await uploadFile(faviconFile);
        if (faviconUrl) finalSettings.FAVICON_URL = faviconUrl;
      }
      if (ogImageFile) {
        const ogImageUrl = await uploadFile(ogImageFile);
        if (ogImageUrl) finalSettings.SEO_OG_IMAGE = ogImageUrl;
      }

      await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}` 
        },
        body: JSON.stringify(finalSettings)
      });
      alert('Settings saved successfully!');
    } catch (err) {
      alert('Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6">
        <h1 className="text-2xl font-bold text-white tracking-tight">Global Settings</h1>
      </div>
      
      <div className="flex border-b border-dark-border mb-6">
        <button
          className={`px-4 py-2 text-sm font-medium ${activeTab === 'branding' ? 'text-brand border-b-2 border-brand' : 'text-gray-400 hover:text-gray-300'}`}
          onClick={() => setActiveTab('branding')}
        >
          Branding
        </button>
        <button
          className={`px-4 py-2 text-sm font-medium ${activeTab === 'payment' ? 'text-brand border-b-2 border-brand' : 'text-gray-400 hover:text-gray-300'}`}
          onClick={() => setActiveTab('payment')}
        >
          Payment Gateway
        </button>
        <button
          className={`px-4 py-2 text-sm font-medium ${activeTab === 'data' ? 'text-brand border-b-2 border-brand' : 'text-gray-400 hover:text-gray-300'}`}
          onClick={() => setActiveTab('data')}
        >
          Data Management
        </button>
        <button
          className={`px-4 py-2 text-sm font-medium ${activeTab === 'notifications' ? 'text-brand border-b-2 border-brand' : 'text-gray-400 hover:text-gray-300'}`}
          onClick={() => setActiveTab('notifications')}
        >
          Notifications
        </button>
        <button
          className={`px-4 py-2 text-sm font-medium ${activeTab === 'seo' ? 'text-brand border-b-2 border-brand' : 'text-gray-400 hover:text-gray-300'}`}
          onClick={() => setActiveTab('seo')}
        >
          SEO
        </button>
      </div>

      {activeTab === 'branding' && (
        <Card>
          <CardHeader>
            <CardTitle>Branding</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">App Name</label>
              <Input 
                value={settings.APP_NAME || ""} 
                onChange={e => setSettings({...settings, APP_NAME: e.target.value})} 
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Upload Logo</label>
                <input type="file" className="text-sm text-gray-300" onChange={e => setLogoFile(e.target.files?.[0] || null)} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Upload Favicon</label>
                <input type="file" className="text-sm text-gray-300" onChange={e => setFaviconFile(e.target.files?.[0] || null)} />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === 'payment' && (
        <Card>
          <CardHeader>
            <CardTitle>Payment Gateways & Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <h3 className="text-md font-semibold text-white">Manual Transfer</h3>
            <div className="flex items-center mb-4">
              <input 
                type="checkbox" 
                className="w-4 h-4 mr-2"
                checked={settings.PAYMENT_METHOD_MANUAL === "true"}
                onChange={e => setSettings({...settings, PAYMENT_METHOD_MANUAL: e.target.checked ? "true" : "false"})}
              />
              <span className="text-sm text-gray-300">Enable Manual Transfer</span>
            </div>
            {settings.PAYMENT_METHOD_MANUAL === "true" && (
              <div className="grid grid-cols-2 gap-4 pl-6 border-l-2 border-dark-border">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Bank Name / Receiver Name</label>
                  <Input 
                    value={settings.PAYMENT_BANK_NAME || ""} 
                    onChange={e => setSettings({...settings, PAYMENT_BANK_NAME: e.target.value})} 
                    placeholder="e.g. PT WA Notif"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Bank Account Number</label>
                  <Input 
                    value={settings.PAYMENT_BANK_ACCOUNT || ""} 
                    onChange={e => setSettings({...settings, PAYMENT_BANK_ACCOUNT: e.target.value})} 
                    placeholder="e.g. BCA - 1234567890"
                  />
                </div>
              </div>
            )}

            <hr className="border-dark-border my-6" />

            <h3 className="text-md font-semibold text-white">Duitku (QRIS API Direct)</h3>
            <div className="flex items-center mb-4">
              <input 
                type="checkbox" 
                className="w-4 h-4 mr-2"
                checked={settings.PAYMENT_METHOD_DUITKU === "true"}
                onChange={e => setSettings({...settings, PAYMENT_METHOD_DUITKU: e.target.checked ? "true" : "false"})}
              />
              <span className="text-sm text-gray-300">Enable Duitku QRIS</span>
            </div>
            {settings.PAYMENT_METHOD_DUITKU === "true" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-6 border-l-2 border-dark-border">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Environment</label>
                  <select 
                    className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2 text-white focus:outline-none focus:border-brand"
                    value={settings.DUITKU_ENVIRONMENT || "production"}
                    onChange={e => setSettings({...settings, DUITKU_ENVIRONMENT: e.target.value})}
                  >
                    <option value="sandbox">Sandbox (Testing)</option>
                    <option value="production">Production</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Merchant Code</label>
                  <Input 
                    value={settings.DUITKU_MERCHANT_CODE || ""} 
                    onChange={e => setSettings({...settings, DUITKU_MERCHANT_CODE: e.target.value})} 
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-300 mb-1">API Key</label>
                  <Input 
                    type="password"
                    value={settings.DUITKU_API_KEY || ""} 
                    onChange={e => setSettings({...settings, DUITKU_API_KEY: e.target.value})} 
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === 'data' && (
        <Card>
          <CardHeader>
            <CardTitle>Data Management (Backup & Restore)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <h3 className="text-sm font-medium text-white mb-2">Backup Database</h3>
              <p className="text-xs text-gray-400 mb-3">Download a full SQL dump of the current database.</p>
              <Button variant="outline" onClick={handleBackup} disabled={backupLoading}>
                {backupLoading ? 'Generating...' : 'Download Backup (.sql)'}
              </Button>
            </div>
            
            <hr className="border-dark-border" />
            
            <div>
              <h3 className="text-sm font-medium text-white mb-2">Restore Database</h3>
              <p className="text-xs text-gray-400 mb-3">Upload a previously generated SQL dump to restore the database. <strong className="text-red-400">Warning: This will overwrite current data!</strong></p>
              <div className="flex items-center space-x-4">
                <input 
                  type="file" 
                  accept=".sql"
                  className="text-sm text-gray-300 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-dark-surface file:text-white hover:file:bg-dark-surface/80" 
                  onChange={e => setDbBackupFile(e.target.files?.[0] || null)} 
                />
                <Button 
                  variant="primary" 
                  className="bg-red-600 hover:bg-red-700 text-white" 
                  onClick={handleRestore} 
                  disabled={restoreLoading || !dbBackupFile}
                >
                  {restoreLoading ? 'Restoring...' : 'Restore Database'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === 'notifications' && (
        <Card>
          <CardHeader>
            <CardTitle>System Notifications Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Admin Phone Number</label>
                <Input 
                  value={settings.ADMIN_PHONE_NUMBER || ""} 
                  onChange={e => setSettings({...settings, ADMIN_PHONE_NUMBER: e.target.value})} 
                  placeholder="e.g. 62812..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">System WhatsApp Device (Sender)</label>
                <select 
                  className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2 text-white focus:outline-none focus:border-brand transition-colors"
                  value={settings.SYSTEM_WHATSAPP_SESSION_ID || ""}
                  onChange={e => setSettings({...settings, SYSTEM_WHATSAPP_SESSION_ID: e.target.value})}
                >
                  <option value="">-- Select Device --</option>
                  {adminSessions.map(s => (
                    <option key={s.id} value={s.id}>{s.sessionName} {s.phoneNumber ? `(${s.phoneNumber})` : ''}</option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">Connect a device in your Dashboard first.</p>
              </div>
            </div>

            <hr className="border-dark-border" />
            <h3 className="text-md font-semibold text-white">Templates to User</h3>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Welcome Notification</label>
              <textarea 
                className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2 text-white h-24 focus:outline-none focus:border-brand"
                value={settings.NOTIF_WELCOME_TEMPLATE || ""}
                onChange={e => setSettings({...settings, NOTIF_WELCOME_TEMPLATE: e.target.value})}
              />
              <p className="text-xs text-gray-500 mt-1">Variables: {'{name}, {email}, {app_name}'}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Order Notification</label>
              <textarea 
                className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2 text-white h-24 focus:outline-none focus:border-brand"
                value={settings.NOTIF_ORDER_TEMPLATE || ""}
                onChange={e => setSettings({...settings, NOTIF_ORDER_TEMPLATE: e.target.value})}
              />
              <p className="text-xs text-gray-500 mt-1">Variables: {'{name}, {package}, {amount}, {app_name}'}</p>
            </div>

            <hr className="border-dark-border" />
            <h3 className="text-md font-semibold text-white">Templates to Admin</h3>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">New User Registered</label>
              <textarea 
                className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2 text-white h-24 focus:outline-none focus:border-brand"
                value={settings.NOTIF_ADMIN_NEW_USER || ""}
                onChange={e => setSettings({...settings, NOTIF_ADMIN_NEW_USER: e.target.value})}
              />
              <p className="text-xs text-gray-500 mt-1">Variables: {'{name}, {email}, {phone}, {app_name}'}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">New Order Placed</label>
              <textarea 
                className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2 text-white h-24 focus:outline-none focus:border-brand"
                value={settings.NOTIF_ADMIN_NEW_ORDER || ""}
                onChange={e => setSettings({...settings, NOTIF_ADMIN_NEW_ORDER: e.target.value})}
              />
              <p className="text-xs text-gray-500 mt-1">Variables: {'{name}, {package}, {amount}, {phone}, {app_name}'}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === 'seo' && (
        <Card>
          <CardHeader>
            <CardTitle>Landing Page & SEO Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">SEO Title</label>
              <Input 
                value={settings.SEO_TITLE || ""} 
                onChange={e => setSettings({...settings, SEO_TITLE: e.target.value})} 
                placeholder="e.g. SaaS WhatsApp Notif"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">SEO Description</label>
              <textarea 
                className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2 text-white h-24 focus:outline-none focus:border-brand"
                value={settings.SEO_DESCRIPTION || ""} 
                onChange={e => setSettings({...settings, SEO_DESCRIPTION: e.target.value})} 
                placeholder="Describe your service in a few sentences..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">SEO Keywords</label>
              <Input 
                value={settings.SEO_KEYWORDS || ""} 
                onChange={e => setSettings({...settings, SEO_KEYWORDS: e.target.value})} 
                placeholder="e.g. whatsapp, notifikasi, saas, api"
              />
              <p className="text-xs text-gray-500 mt-1">Pisahkan dengan koma.</p>
            </div>
            
            <hr className="border-dark-border" />
            
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">SEO Image (OpenGraph Image)</label>
              <div className="flex items-center space-x-4">
                {settings.SEO_OG_IMAGE && !ogImageFile && (
                  <img src={settings.SEO_OG_IMAGE} alt="SEO OpenGraph" className="h-16 w-32 object-cover rounded bg-white p-1" />
                )}
                <div className="flex-1">
                  <input 
                    type="file" 
                    accept="image/*"
                    className="text-sm text-gray-300 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-dark-surface file:text-white hover:file:bg-dark-surface/80"
                    onChange={e => setOgImageFile(e.target.files?.[0] || null)}
                  />
                  <p className="text-xs text-gray-500 mt-1">Image for social media link preview (Disarankan 1200x630px).</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {(activeTab === 'branding' || activeTab === 'payment' || activeTab === 'notifications' || activeTab === 'seo') && (
        <div className="flex justify-end pt-4">
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Settings'}
          </Button>
        </div>
      )}
    </div>
  );
}
