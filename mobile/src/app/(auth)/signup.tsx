import { router } from 'expo-router';
import { ArrowRight, LockKeyhole, LogIn, Mail, User } from 'lucide-react-native';
import { useRef } from 'react';
import { View, type TextInputInstance } from 'react-native';

import { AuthScreenLayout, OrDivider } from '@/components/auth/auth-screen-layout';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { useIsSmallScreen } from '@/hooks/use-small-screen';
import { useForm } from '@/hooks/use-form';
import { useThemeColor } from '@/hooks/use-theme-color';
import { signUp } from '@/services/auth-service';
import { successFeedback } from '@/utils/vibration-feedback';
import { validateSignup, type SignupValues } from '@/utils/validation';

const INITIAL_VALUES: SignupValues = {
  fullName: '',
  identifier: '',
  password: '',
  confirmPassword: '',
};

export default function SignupScreen() {
  const compact = useIsSmallScreen();
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);
  const handleSignup = async (values: SignupValues) => {
    await signUp(values);
    successFeedback();
    router.replace('/home');
  };

  const { values, errors, formError, isSubmitting, setField, submit } = useForm(
    INITIAL_VALUES,
    validateSignup,
    handleSignup,
  );
  const gold = useThemeColor('--color-gold-light');
  // Opened from login with "Create New Account": go back to it; opened directly: replace with it.
  const goToLogin = () => (router.canGoBack() ? router.back() : router.replace('/login'));

  return (
    <AuthScreenLayout title="Create Account" subtitle="Join the Arena and start your Ludo journey" dense>
      {formError && <FormMessage message={formError} />}

      <View className="gap-2.5">
        <TextField
          label="Full Name"
          icon={User}
          placeholder="Full Name"
          compact={compact}
          value={values.fullName}
          onChangeText={setField('fullName')}
          error={errors.fullName}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => emailRef.current?.focus()}
        />
        <TextField
          ref={emailRef}
          label="Email or Mobile Number"
          icon={Mail}
          placeholder="Email or Mobile Number"
          compact={compact}
          value={values.identifier}
          onChangeText={setField('identifier')}
          error={errors.identifier}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <TextField
          ref={passwordRef}
          label="Password"
          icon={LockKeyhole}
          placeholder="Password"
          compact={compact}
          value={values.password}
          onChangeText={setField('password')}
          error={errors.password}
          secure
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => confirmRef.current?.focus()}
        />
        <TextField
          ref={confirmRef}
          label="Confirm Password"
          icon={LockKeyhole}
          placeholder="Confirm Password"
          compact={compact}
          value={values.confirmPassword}
          onChangeText={setField('confirmPassword')}
          error={errors.confirmPassword}
          secure
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
      </View>


      <Button
        label="Create Account"
        trailingIcon={ArrowRight}
        size={compact ? 'md' : 'lg'}
        loading={isSubmitting}
        onPress={submit}
        accessibilityHint="Creates your Ludo Arena account"
      />

      <OrDivider />

      <Button
        label="I Already Have an Account"
        variant="outline"
        size="md"
        icon={<LogIn size={18} color={gold} strokeWidth={2.2} />}
        onPress={goToLogin}
        accessibilityHint="Opens the login form"
      />
    </AuthScreenLayout>
  );
}
