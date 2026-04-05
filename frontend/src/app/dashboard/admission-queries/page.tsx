'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Search, Phone, Mail, User, Calendar, ArrowRight } from 'lucide-react';
import { api, endpoints } from '@/lib/api/client';
import { toast } from 'sonner';

interface AdmissionQuery {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  student_name: string;
  interested_class: string;
  status: 'pending' | 'in_progress' | 'converted' | 'rejected';
  priority: 'low' | 'medium' | 'high';
  source: string;
  created_at: string;
}

export default function AdmissionQueriesPage() {
  const [queries, setQueries] = useState<AdmissionQuery[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  useEffect(() => {
    fetchQueries();
  }, []);

  const fetchQueries = async () => {
    setLoading(true);
    try {
      const data = await api.get('/admission-queries');
      setQueries(data);
    } catch (error) {
      // Demo data if API not ready
      setQueries([
        { id: '1', first_name: 'Thomas', last_name: 'Clark', email: 'thomas@email.com', phone: '+1-555-3001', student_name: 'Sophie Clark', interested_class: 'Grade 1', status: 'pending', priority: 'high', source: 'Website', created_at: '2026-03-12' },
        { id: '2', first_name: 'Maria', last_name: 'Garcia', email: 'maria@email.com', phone: '+1-555-3002', student_name: 'Carlos Garcia', interested_class: 'Grade 2', status: 'in_progress', priority: 'medium', source: 'Referral', created_at: '2026-03-11' },
      ]);
    }
    setLoading(false);
  };

  const getStatusBadge = (status: string) => {
    const colors: Record<string, string> = {
      pending: 'bg-yellow-500',
      in_progress: 'bg-blue-500',
      converted: 'bg-green-500',
      rejected: 'bg-red-500',
    };
    return <Badge className={colors[status] || 'bg-gray-500'}>{status.replace('_', ' ')}</Badge>;
  };

  const getPriorityBadge = (priority: string) => {
    const colors: Record<string, string> = {
      low: 'bg-green-500',
      medium: 'bg-yellow-500',
      high: 'bg-red-500',
    };
    return <Badge variant="outline" className={colors[priority]}>{priority}</Badge>;
  };

  const filteredQueries = queries.filter(q =>
    q.student_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    q.first_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    q.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="p-6 space-y-6"
    >
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            Admission Queries
          </h1>
          <p className="text-gray-500 mt-1">Manage admission inquiries and follow-ups</p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-to-r from-blue-600 to-purple-600">
              <Plus className="w-4 h-4 mr-2" /> Add Query
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>New Admission Query</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div className="grid grid-cols-2 gap-4">
                <Input placeholder="Parent First Name" />
                <Input placeholder="Parent Last Name" />
              </div>
              <Input placeholder="Email" type="email" />
              <Input placeholder="Phone" />
              <Input placeholder="Student Name" />
              <Input placeholder="Interested Class" />
              <Button onClick={() => { toast.success('Query added!'); setIsAddDialogOpen(false); }} className="w-full">
                Save Query
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex gap-4">
        <Card className="flex-1 border-0 shadow-md bg-gradient-to-br from-blue-50 to-white">
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-blue-600">{queries.length}</div>
            <div className="text-sm text-gray-500">Total Queries</div>
          </CardContent>
        </Card>
        <Card className="flex-1 border-0 shadow-md bg-gradient-to-br from-yellow-50 to-white">
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-yellow-600">
              {queries.filter(q => q.status === 'pending').length}
            </div>
            <div className="text-sm text-gray-500">Pending</div>
          </CardContent>
        </Card>
        <Card className="flex-1 border-0 shadow-md bg-gradient-to-br from-green-50 to-white">
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-green-600">
              {queries.filter(q => q.status === 'converted').length}
            </div>
            <div className="text-sm text-gray-500">Converted</div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-0 shadow-lg">
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle>Admission Inquiries</CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                placeholder="Search queries..."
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
                <TableHead>Parent</TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredQueries.map((query, index) => (
                <motion.tr
                  key={query.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="hover:bg-gray-50"
                >
                  <TableCell>
                    <div className="font-medium">{query.first_name} {query.last_name}</div>
                    <div className="text-sm text-gray-500 flex items-center gap-1">
                      <Mail className="w-3 h-3" /> {query.email}
                    </div>
                  </TableCell>
                  <TableCell>{query.student_name}</TableCell>
                  <TableCell>{query.interested_class}</TableCell>
                  <TableCell>{getStatusBadge(query.status)}</TableCell>
                  <TableCell>{getPriorityBadge(query.priority)}</TableCell>
                  <TableCell>{query.source}</TableCell>
                  <TableCell>
                    <Button size="sm" variant="ghost" onClick={() => toast.info('Opening details...')}>
                      View <ArrowRight className="w-4 h-4 ml-1" />
                    </Button>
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
