import { ChevronRight, LockKeyhole, Mail } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { View, type TextInputInstance } from 'react-native';

import { AuthScreenLayout } from '@/components/auth/auth-screen-layout';
import { AnimatedMascot } from '@/components/game/animated-mascot';
import { AnimatedDice } from '@/components/game/animated-dice';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { TextLink } from '@/components/ui/text-link';
import { useIsSmallScreen } from '@/hooks/use-small-screen';
import { useForm } from '@/hooks/use-form';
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
    const user = await logIn(values);
    successFeedback();
    setNotice(`Welcome back, ${user.name}! You're logged in.`);
  };

  const { values, errors, formError, isSubmitting, setField, submit } = useForm(
    INITIAL_VALUES,
    validateLogin,
    handleLogin,
  );
  const mascot = compact ? 62 : 80;

  return (
    <AuthScreenLayout
      activeTab="login"
      title="Welcome Back!"
      subtitle="Roll, Play, Win — Your Ludo Journey Continues!"
      cornerLeft={
        <>
          <AnimatedMascot color="blue" size={mascot} cheer index={1} />
          <AnimatedMascot color="yellow" size={mascot * 0.8} cheer index={2} />
        </>
      }
      cornerRight={
        <>
          <AnimatedDice size={mascot * 0.6} index={3} />
          <AnimatedMascot color="red" size={mascot} crown cheer index={4} />
        </>
      }>
      {formError && <FormMessage message={formError} />}
      {notice && !formError && <FormMessage message={notice} tone="info" />}

      <View className={compact ? 'gap-2.5' : 'gap-3.5'}>
        <TextField
          label="Email or Mobile"
          icon={Mail}
          placeholder="Email or Mobile"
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
          tone="default"
          variant="caption"
          onPress={() => setNotice(FORGOT_PASSWORD_NOTICE)}
          className="self-end"
        />
      </View>

      <Button
        label="Login"
        trailingIcon={ChevronRight}
        size={compact ? 'md' : 'lg'}
        loading={isSubmitting}
        onPress={submit}
        accessibilityHint="Signs you in to your account"
      />
    </AuthScreenLayout>
  );
}
