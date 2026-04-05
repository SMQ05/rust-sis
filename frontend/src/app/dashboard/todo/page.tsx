'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Plus, Calendar, Trash2, CheckCircle2, Circle, Clock } from 'lucide-react';
import { toast } from 'sonner';

interface Todo {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: 'low' | 'medium' | 'high';
  due_date: string;
  status: 'pending' | 'completed';
  assigned_to?: string;
}

export default function TodoPage() {
  const [todos, setTodos] = useState<Todo[]>([
    { id: '1', title: 'Prepare exam schedule', description: 'Create and publish mid-term exam schedule', category: 'Academic', priority: 'high', due_date: '2026-03-15', status: 'pending' },
    { id: '2', title: 'Review admission applications', description: 'Review pending admission queries', category: 'Administrative', priority: 'medium', due_date: '2026-03-13', status: 'in_progress' as any },
    { id: '3', title: 'Order lab equipment', description: 'Purchase new microscopes', category: 'Administrative', priority: 'low', due_date: '2026-03-20', status: 'completed' },
  ]);
  const [newTodo, setNewTodo] = useState('');

  const toggleTodo = (id: string) => {
    setTodos(todos.map(t => 
      t.id === id ? { ...t, status: t.status === 'completed' ? 'pending' : 'completed' } : t
    ));
  };

  const deleteTodo = (id: string) => {
    setTodos(todos.filter(t => t.id !== id));
    toast.success('Task deleted');
  };

  const addTodo = () => {
    if (!newTodo.trim()) return;
    setTodos([...todos, {
      id: Date.now().toString(),
      title: newTodo,
      description: '',
      category: 'General',
      priority: 'medium',
      due_date: new Date().toISOString().split('T')[0],
      status: 'pending'
    }]);
    setNewTodo('');
    toast.success('Task added');
  };

  const getPriorityColor = (priority: string) => {
    const colors: Record<string, string> = {
      low: 'bg-green-100 text-green-700',
      medium: 'bg-yellow-100 text-yellow-700',
      high: 'bg-red-100 text-red-700',
    };
    return colors[priority] || 'bg-gray-100';
  };

  const pendingTodos = todos.filter(t => t.status !== 'completed');
  const completedTodos = todos.filter(t => t.status === 'completed');

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="p-6 space-y-6 max-w-4xl mx-auto"
    >
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            To-Do List
          </h1>
          <p className="text-gray-500 mt-1">Manage your tasks and reminders</p>
        </div>
        <div className="flex gap-2">
          <div className="text-right mr-4">
            <div className="text-2xl font-bold text-blue-600">{pendingTodos.length}</div>
            <div className="text-sm text-gray-500">Pending</div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-green-600">{completedTodos.length}</div>
            <div className="text-sm text-gray-500">Completed</div>
          </div>
        </div>
      </div>

      <Card className="border-0 shadow-lg">
        <CardContent className="p-4">
          <div className="flex gap-2">
            <Input
              placeholder="Add a new task..."
              value={newTodo}
              onChange={(e) => setNewTodo(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && addTodo()}
              className="flex-1"
            />
            <Button onClick={addTodo} className="bg-gradient-to-r from-blue-600 to-purple-600">
              <Plus className="w-4 h-4 mr-2" /> Add
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <AnimatePresence>
          {todos.map((todo, index) => (
            <motion.div
              key={todo.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -100 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card className={`border-0 shadow-md transition-all ${todo.status === 'completed' ? 'opacity-60' : ''}`}>
                <CardContent className="p-4 flex items-center gap-4">
                  <Checkbox
                    checked={todo.status === 'completed'}
                    onCheckedChange={() => toggleTodo(todo.id)}
                    className="w-6 h-6"
                  />
                  <div className="flex-1">
                    <div className={`font-medium ${todo.status === 'completed' ? 'line-through text-gray-400' : ''}`}>
                      {todo.title}
                    </div>
                    <div className="text-sm text-gray-500 flex items-center gap-4 mt-1">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> {todo.due_date}
                      </span>
                      <Badge variant="secondary" className={getPriorityColor(todo.priority)}>
                        {todo.priority}
                      </Badge>
                      <Badge variant="outline">{todo.category}</Badge>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => deleteTodo(todo.id)}>
                    <Trash2 className="w-4 h-4 text-red-500" />
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
