'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Search, User, LogIn, LogOut, Car, Building } from 'lucide-react';
import { toast } from 'sonner';

interface Visitor {
  id: string;
  name: string;
  email: string;
  phone: string;
  organization: string;
  purpose: string;
  meet_with: string;
  check_in_time: string;
  check_out_time: string | null;
  status: 'in' | 'out';
  vehicle_number?: string;
}

export default function VisitorsPage() {
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isCheckInOpen, setIsCheckInOpen] = useState(false);

  useEffect(() => {
    // Demo data
    setVisitors([
      { id: '1', name: 'Dr. Sarah Johnson', email: 'sarah@textbook.com', phone: '+1-555-4001', organization: 'Pearson Education', purpose: 'Textbook vendor meeting', meet_with: 'Principal', check_in_time: '09:30 AM', check_out_time: '10:45 AM', status: 'out' },
      { id: '2', name: 'Michael Chen', email: 'm.chen@tech.edu', phone: '+1-555-4002', organization: 'EduTech Solutions', purpose: 'Software demonstration', meet_with: 'IT Manager', check_in_time: '11:00 AM', check_out_time: null, status: 'in' },
      { id: '3', name: 'Patricia Williams', email: 'p.williams@email.com', phone: '+1-555-4003', organization: '', purpose: 'Parent teacher meeting', meet_with: 'Mr. Smith', check_in_time: '02:00 PM', check_out_time: null, status: 'in', vehicle_number: 'ABC-1234' },
    ]);
  }, []);

  const handleCheckOut = (id: string) => {
    setVisitors(visitors.map(v => 
      v.id === id ? { ...v, status: 'out', check_out_time: new Date().toLocaleTimeString() } : v
    ));
    toast.success('Visitor checked out');
  };

  const getStatusBadge = (status: string) => {
    return status === 'in' 
      ? <Badge className="bg-green-500"><LogIn className="w-3 h-3 mr-1" /> In</Badge>
      : <Badge variant="secondary"><LogOut className="w-3 h-3 mr-1" /> Out</Badge>;
  };

  const filteredVisitors = visitors.filter(v =>
    v.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    v.purpose.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const currentVisitors = visitors.filter(v => v.status === 'in');

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="p-6 space-y-6"
    >
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            Visitor Management
          </h1>
          <p className="text-gray-500 mt-1">Track and manage school visitors</p>
        </div>
        <Dialog open={isCheckInOpen} onOpenChange={setIsCheckInOpen}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-to-r from-green-600 to-blue-600">
              <Plus className="w-4 h-4 mr-2" /> Check In Visitor
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Visitor Check In</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <Input placeholder="Full Name" />
              <Input placeholder="Email" type="email" />
              <Input placeholder="Phone" />
              <Input placeholder="Organization (Optional)" />
              <Input placeholder="Purpose of Visit" />
              <Input placeholder="Meeting With" />
              <Input placeholder="Vehicle Number (Optional)" />
              <Button onClick={() => { toast.success('Visitor checked in!'); setIsCheckInOpen(false); }} className="w-full">
                Check In
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card className="border-0 shadow-md bg-gradient-to-br from-blue-50 to-white">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-blue-100 rounded-full">
              <User className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <div className="text-2xl font-bold text-blue-600">{visitors.length}</div>
              <div className="text-sm text-gray-500">Total Visitors Today</div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md bg-gradient-to-br from-green-50 to-white">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-green-100 rounded-full">
              <LogIn className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <div className="text-2xl font-bold text-green-600">{currentVisitors.length}</div>
              <div className="text-sm text-gray-500">Currently Inside</div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md bg-gradient-to-br from-purple-50 to-white">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-purple-100 rounded-full">
              <Building className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <div className="text-2xl font-bold text-purple-600">
                {visitors.filter(v => v.organization).length}
              </div>
              <div className="text-sm text-gray-500">Business Visitors</div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-0 shadow-lg">
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle>Visitor Log</CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                placeholder="Search visitors..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Visitor</TableHead>
                <TableHead>Organization</TableHead>
                <TableHead>Purpose</TableHead>
                <TableHead>Meeting With</TableHead>
                <TableHead>Check In</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredVisitors.map((visitor, index) => (
                <motion.tr
                  key={visitor.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="hover:bg-gray-50"
                >
                  <TableCell>
                    <div className="font-medium">{visitor.name}</div>
                    <div className="text-sm text-gray-500">{visitor.phone}</div>
                  </TableCell>
                  <TableCell>{visitor.organization || '-'}</TableCell>
                  <TableCell>{visitor.purpose}</TableCell>
                  <TableCell>{visitor.meet_with}</TableCell>
                  <TableCell>{visitor.check_in_time}</TableCell>
                  <TableCell>{getStatusBadge(visitor.status)}</TableCell>
                  <TableCell>
                    {visitor.status === 'in' ? (
                      <Button size="sm" variant="outline" onClick={() => handleCheckOut(visitor.id)}>
                        <LogOut className="w-4 h-4 mr-1" /> Check Out
                      </Button>
                    ) : (
                      <span className="text-sm text-gray-500">{visitor.check_out_time}</span>
                    )}
                  </TableCell>
                </motion.tr>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </motion.div>
  );
}
