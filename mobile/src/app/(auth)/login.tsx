import { router } from 'expo-router';
import { ArrowRight, LockKeyhole, Mail, UserPlus } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { View, type TextInputInstance } from 'react-native';

import { AuthScreenLayout, OrDivider } from '@/components/auth/auth-screen-layout';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { TextLink } from '@/components/ui/text-link';
import { useIsSmallScreen } from '@/hooks/use-small-screen';
import { useForm } from '@/hooks/use-form';
import { useThemeColor } from '@/hooks/use-theme-color';
import { logIn } from '@/services/auth-service';
import { successFeedback } from '@/utils/vibration-feedback';
import { validateLogin, type LoginValues } from '@/utils/validation';

const INITIAL_VALUES: LoginValues = { identifier: '', password: '' };

const FORGOT_PASSWORD_NOTICE = 'Password reset is coming soon.';

export default function LoginScreen() {
  const compact = useIsSmallScreen();
  const passwordRef = useRef<TextInputInstance>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const handleLogin = async (values: LoginValues) => {
    setNotice(null);
    await logIn(values);
    successFeedback();
    router.replace('/home');
  };

  const { values, errors, formError, isSubmitting, setField, submit } = useForm(
    INITIAL_VALUES,
    validateLogin,
    handleLogin,
  );
  const gold = useThemeColor('--color-gold-light');

  return (
    <AuthScreenLayout title="Welcome Back" subtitle="Login to continue your Ludo journey">
      {formError && <FormMessage message={formError} />}
      {notice && !formError && <FormMessage message={notice} tone="info" />}

      <View className={compact ? 'gap-2.5' : 'gap-3'}>
        <TextField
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
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
        <TextLink
          label="Forgot Password?"
          tone="gold"
          variant="caption"
          onPress={() => setNotice(FORGOT_PASSWORD_NOTICE)}
          className="self-end"
        />
      </View>

      <Button
        label="Login"
        trailingIcon={ArrowRight}
        size={compact ? 'md' : 'lg'}
        loading={isSubmitting}
        onPress={submit}
        accessibilityHint="Signs you in to your account"
      />

      <OrDivider />

      <Button
        label="Create New Account"
        variant="outline"
        size="md"
        icon={<UserPlus size={18} color={gold} strokeWidth={2.2} />}
        onPress={() => router.push('/signup')}
        accessibilityHint="Opens the sign-up form"
      />
    </AuthScreenLayout>
  );
}
