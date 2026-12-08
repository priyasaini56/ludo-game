import { ChevronRight, LockKeyhole, Mail, User } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { View, type TextInputInstance } from 'react-native';

import { AuthScreenLayout } from '@/components/auth/auth-screen-layout';
import { AnimatedMascot } from '@/components/game/animated-mascot';
import { AnimatedDice } from '@/components/game/animated-dice';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { TextLink } from '@/components/ui/text-link';
import { useIsSmallScreen } from '@/hooks/use-small-screen';
import { useForm } from '@/hooks/use-form';
import { signUp } from '@/services/auth-service';
import { successFeedback } from '@/utils/vibration-feedback';
import { validateSignup, type SignupValues } from '@/utils/validation';

const INITIAL_VALUES: SignupValues = {
  fullName: '',
  identifier: '',
  password: '',
  confirmPassword: '',
  acceptedTerms: false,
};

const TERMS_NOTICE = 'The Terms & Privacy Policy page is coming soon.';

export default function SignupScreen() {
  const compact = useIsSmallScreen();
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const handleSignup = async (values: SignupValues) => {
    setNotice(null);
    const user = await signUp(values);
    successFeedback();
    setNotice(`Welcome to Ludo Arena, ${user.name}! Your account is ready.`);
  };

  const { values, errors, formError, isSubmitting, setField, submit } = useForm(
    INITIAL_VALUES,
    validateSignup,
    handleSignup,
  );
  const mascot = compact ? 62 : 70;

  return (
    <AuthScreenLayout
      activeTab="signup"
      title="Create Your Account"
      subtitle="Join Ludo Arena and start playing!"
      dense
      cornerLeft={
        <>
          <AnimatedMascot color="blue" size={mascot} cheer index={1} />
          <AnimatedDice size={mascot * 0.6} tilt={10} index={2} />
        </>
      }
      cornerRight={
        <>
          <AnimatedMascot color="yellow" size={mascot * 0.8} cheer index={3} />
          <AnimatedMascot color="green" size={mascot} cheer index={4} />
        </>
      }>
      {formError && <FormMessage message={formError} />}
      {notice && !formError && <FormMessage message={notice} tone="info" />}

      <View className="gap-2.5">
        <TextField
          label="Full Name"
          icon={User}
          placeholder="Full Name"
          appearance="light"
          compact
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
          label="Email or Mobile"
          icon={Mail}
          placeholder="Email or Mobile"
          appearance="light"
          compact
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
          appearance="light"
          compact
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
          appearance="light"
          compact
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

      <View className="gap-1">
        <Checkbox
          checked={values.acceptedTerms}
          onChange={setField('acceptedTerms')}
          invalid={Boolean(errors.acceptedTerms)}
          accessibilityLabel="I agree to the Terms and Privacy Policy">
          <AppText variant="caption" tone="soft">
            I agree to the{' '}
          </AppText>
          <TextLink
            label="Terms & Privacy Policy"
            variant="caption"
            tone="gold"
            onPress={() => setNotice(TERMS_NOTICE)}
          />
        </Checkbox>
        {errors.acceptedTerms && (
          <AppText variant="caption" tone="error" className="px-1">
            {errors.acceptedTerms}
          </AppText>
        )}
      </View>

      <Button
        label="Create Account"
        trailingIcon={ChevronRight}
        size={compact ? 'md' : 'lg'}
        loading={isSubmitting}
        onPress={submit}
        accessibilityHint="Creates your Ludo Arena account"
      />
    </AuthScreenLayout>
  );
}
