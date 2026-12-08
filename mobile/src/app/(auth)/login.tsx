import { ChevronRight, LockKeyhole, Mail } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { View, type TextInputInstance } from 'react-native';
import Animated from 'react-native-reanimated';

import { Logo } from '@/components/common/logo';
import { MascotParade } from '@/components/game/mascot-parade';
import { AppleIcon, GoogleIcon } from '@/components/icons/brand-icons';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DividerText } from '@/components/ui/divider-text';
import { InlineAlert } from '@/components/ui/inline-alert';
import { Screen } from '@/components/ui/screen';
import { SegmentedTabs, type SegmentedTab } from '@/components/ui/segmented-tabs';
import { TextField } from '@/components/ui/text-field';
import { TextLink } from '@/components/ui/text-link';
import { useLoginForm, type LoginValues } from '@/hooks/use-login-form';
import { enter } from '@/theme/motion';

type AuthTab = 'login' | 'signup';

const AUTH_TABS: readonly SegmentedTab<AuthTab>[] = [
  { value: 'login', label: 'Login' },
  { value: 'signup', label: 'Sign Up' },
];

const COMING_SOON = {
  signup: 'Sign up is coming next. Hang tight!',
  forgot: 'Password reset is coming soon.',
  google: 'Google sign-in is coming soon.',
  apple: 'Apple sign-in is coming soon.',
} as const;

// Replaced by the Supabase Auth call once the auth service is added.
async function signIn(_values: LoginValues): Promise<void> {
  throw new Error("Sign-in isn't connected yet. We're wiring up accounts next.");
}

export default function LoginScreen() {
  const passwordRef = useRef<TextInputInstance>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { values, errors, formError, isSubmitting, setField, submit } = useLoginForm(signIn);

  const handleTabChange = (tab: AuthTab) => {
    setNotice(tab === 'signup' ? COMING_SOON.signup : null);
  };

  return (
    <Screen scene="royal" scroll contentClassName="justify-between gap-5 pt-4 pb-4">
      <View className="items-center">
        <Logo width={230} />
      </View>

      <Card entering={enter.fadeUp(2)}>
        <SegmentedTabs tabs={AUTH_TABS} value="login" onChange={handleTabChange} />

        <View className="items-center gap-1">
          <AppText variant="display" align="center" raised>
            Welcome Back!
          </AppText>
          <AppText variant="caption" tone="soft" align="center">
            Roll, Play, Win — Your Ludo Journey Continues!
          </AppText>
        </View>

        {formError && <InlineAlert message={formError} />}
        {notice && !formError && <InlineAlert message={notice} tone="info" />}

        <View className="gap-3">
          <TextField
            label="Email"
            icon={Mail}
            placeholder="Email"
            value={values.email}
            onChangeText={setField('email')}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          <TextField
            ref={passwordRef}
            label="Password"
            icon={LockKeyhole}
            placeholder="Password"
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
          <TextLink label="Forgot Password?" tone="gold" onPress={() => setNotice(COMING_SOON.forgot)} className="self-end" />
        </View>

        <Button
          label="Login"
          trailingIcon={ChevronRight}
          loading={isSubmitting}
          onPress={submit}
          accessibilityHint="Signs you in to your account"
        />

        <DividerText label="Or continue with" />

        <View className="flex-row gap-3">
          <Button
            label="Google"
            variant="light"
            size="md"
            icon={<GoogleIcon />}
            fullWidth={false}
            className="flex-1"
            onPress={() => setNotice(COMING_SOON.google)}
          />
          <Button
            label="Apple"
            variant="light"
            size="md"
            icon={<AppleIcon />}
            fullWidth={false}
            className="flex-1"
            onPress={() => setNotice(COMING_SOON.apple)}
          />
        </View>
      </Card>

      <Animated.View entering={enter.fade(5)}>
        <MascotParade size={46} />
      </Animated.View>
    </Screen>
  );
}
