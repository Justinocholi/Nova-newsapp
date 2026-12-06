import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import DashboardLayout from '@/components/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { api } from '@/lib/api';

const profileSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  phone: z.string().optional(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Must contain uppercase letter')
    .regex(/[0-9]/, 'Must contain a number')
    .regex(/[^a-zA-Z0-9]/, 'Must contain a special character'),
  confirmPassword: z.string(),
}).refine(d => d.newPassword === d.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

type ProfileForm = z.infer<typeof profileSchema>;
type PasswordForm = z.infer<typeof passwordSchema>;

export default function Profile() {
  const { user, token, refreshProfile } = useAuth();
  const { toast } = useToast();
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { firstName: user?.firstName || '', lastName: user?.lastName || '', phone: user?.phone || '' },
  });

  const passwordForm = useForm<PasswordForm>({ resolver: zodResolver(passwordSchema) });

  const { reset } = profileForm;
  useEffect(() => {
    reset({ firstName: user?.firstName ?? '', lastName: user?.lastName ?? '', phone: user?.phone ?? '' });
  }, [reset, user?.firstName, user?.lastName, user?.phone]);

  const onSaveProfile = async (data: ProfileForm) => {
    setSavingProfile(true);
    try {
      await api.put('/users/profile', { first_name: data.firstName, last_name: data.lastName, phone: data.phone || null }, token);
      await refreshProfile();
      toast({ title: 'Profile updated' });
    } catch (error) {
      toast({ title: 'Profile update failed', description: error.message, variant: 'destructive' });
    } finally {
      setSavingProfile(false);
    }
  };

  const onChangePassword = async (data: PasswordForm) => {
    setSavingPassword(true);
    try {
      await api.post('/users/change-password', { old_password: data.currentPassword, new_password: data.newPassword }, token);
      passwordForm.reset();
      toast({ title: 'Password changed' });
    } catch (error) {
      toast({ title: 'Password change failed', description: error.message, variant: 'destructive' });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <DashboardLayout title="My Profile">
      <div className="space-y-6">
        {/* Personal Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Personal Information</CardTitle>
            <CardDescription>Update your name and contact details</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={profileForm.handleSubmit(onSaveProfile)} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>First Name</Label>
                  <Input {...profileForm.register('firstName')} className="mt-1.5" />
                  {profileForm.formState.errors.firstName && (
                    <p className="text-xs text-red-600 mt-1">{profileForm.formState.errors.firstName.message}</p>
                  )}
                </div>
                <div>
                  <Label>Last Name</Label>
                  <Input {...profileForm.register('lastName')} className="mt-1.5" />
                </div>
              </div>
              <div>
                <Label>Email Address</Label>
                <Input value={user?.email} disabled className="mt-1.5 bg-gray-50 dark:bg-gray-800" />
                <p className="text-xs text-muted-foreground mt-1">Email cannot be changed. Contact support for help.</p>
              </div>
              <div>
                <Label>Phone Number (optional)</Label>
                <Input {...profileForm.register('phone')} placeholder="+234 800 000 0000" className="mt-1.5" />
              </div>
              <Button type="submit" className="bg-blue-600 hover:bg-blue-700" disabled={savingProfile}>
                {savingProfile && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Save Changes
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Change Password */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Change Password</CardTitle>
            <CardDescription>Use a strong password with at least 8 characters</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={passwordForm.handleSubmit(onChangePassword)} className="space-y-4">
              <div>
                <Label>Current Password</Label>
                <Input type="password" {...passwordForm.register('currentPassword')} className="mt-1.5" />
              </div>
              <div>
                <Label>New Password</Label>
                <Input type="password" {...passwordForm.register('newPassword')} className="mt-1.5" />
                {passwordForm.formState.errors.newPassword && (
                  <p className="text-xs text-red-600 mt-1">{passwordForm.formState.errors.newPassword.message}</p>
                )}
              </div>
              <div>
                <Label>Confirm New Password</Label>
                <Input type="password" {...passwordForm.register('confirmPassword')} className="mt-1.5" />
                {passwordForm.formState.errors.confirmPassword && (
                  <p className="text-xs text-red-600 mt-1">{passwordForm.formState.errors.confirmPassword.message}</p>
                )}
              </div>
              <Button type="submit" variant="outline" disabled={savingPassword}>
                {savingPassword && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Update Password
              </Button>
            </form>
          </CardContent>
        </Card>

      </div>
    </DashboardLayout>
  );
}
