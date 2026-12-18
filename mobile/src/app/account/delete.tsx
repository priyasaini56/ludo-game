import { router } from 'expo-router';
import { ArrowRight, Bell, Check, ChevronRight, Gamepad2, KeyRound, RotateCcw, Settings, Trash2, Trophy, Users, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ChestArt, PawnsAndDice, ShieldKeyArt, SignpostArt, TrashArt } from '@/components/account/delete-account-art';
import { RewardArt, type RewardArtKind } from '@/components/game/ludo-victory-screen';
import { LoadGate, PlayerPage } from '@/components/player/player-ui';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { useThemeColor, useThemeColors } from '@/hooks/use-theme-color';
import {
  CodeResetError,
  deleteMyAccount,
  fetchAccountSummary,
  OTP_DELIVERY,
  OTP_LENGTH,
  OTP_VALID_MS,
  sendDeletionCode,
  verifyDeletionCode,
} from '@/services/account-service';
import { getCachedUser, logOut } from '@/services/auth-service';
import { formatCount, goOffline, useLoadable } from '@/services/player-service';
import { enter, pressScale } from '@/theme/motion';
import { cn } from '@/utils/class-names';

const STEPS = ['warning', 'summary', 'alternatives', 'verify', 'confirm'] as const;
type Step = (typeof STEPS)[number];

const CONFIRM_WORD = 'DELETE';
const ART_SIZE = 116;

/** Leaves the signed-in part of the app for good, so Back can't return into it. */
function goToLogin() {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/login');
}

/** One step: the illustration, its title and message, then the step's own content. */
function StepView({ id, art, title, message, children }: { id: Step; art: ReactNode; title: string; message: string; children: ReactNode }) {
  return (
    <Animated.View key={id} entering={enter.fadeUp(0)} className="gap-3">
      <View className="items-center gap-1.5 pt-1">
        {art}
        <AppText variant="h2" tone="heading" align="center" accessibilityRole="header">
          {title}
        </AppText>
        <AppText variant="body" tone="soft" align="center" className="px-2">
          {message}
        </AppText>
      </View>
      {children}
    </Animated.View>
  );
}

/** A gold-outlined pill row with a round check, for ticking the final warning. */
function CheckRow({ label, checked, onPress }: { label: string; checked: boolean; onPress: () => void }) {
  const onGold = useThemeColor('--color-text-on-gold');
  return (
    <BouncyPressable
      onPress={onPress}
      scaleTo={pressScale.subtle}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      className={cn(
        'min-h-12 flex-row items-center gap-3 rounded-input border bg-glass px-3.5 py-2',
        checked ? 'border-gold-light shadow-glow-gold' : 'border-gold-line',
      )}>
      <View className={cn('h-5.5 w-5.5 items-center justify-center rounded-full border-2', checked ? 'border-gold-light bg-gradient-gold-rim' : 'border-gold')}>
        {checked && <Check size={12} color={onGold} strokeWidth={3.6} />}
      </View>
      <AppText variant="label" className="flex-1">
        {label}
      </AppText>
    </BouncyPressable>
  );
}

/** One of the "you will lose" tiles: the reward art or a gold icon, the amount and its name. */
function LossTile({ art, icon: Icon, value, label }: { art?: RewardArtKind; icon?: LucideIcon; value: number; label: string }) {
  const gold = useThemeColor('--color-gold-light');
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      className="flex-1 items-center gap-0.5 rounded-input border border-gold-line bg-gradient-tile px-1 pt-2.5 pb-2 shadow-soft">
      <View className="h-10 items-center justify-center">
        {art ? <RewardArt kind={art} size={36} /> : Icon && <Icon size={30} color={gold} fill={gold} fillOpacity={0.35} strokeWidth={1.9} />}
      </View>
      <AppText variant="bodyLarge" tone="heading" numberOfLines={1}>
        {formatCount(value)}
      </AppText>
      <AppText variant="micro" tone="soft" align="center" numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

/** An alternative to deleting: icon, title and line, with a chevron; the whole row is the button. */
function AlternativeRow({ icon: Icon, title, message, onPress, busy = false }: {
  icon: LucideIcon;
  title: string;
  message: string;
  onPress: () => void;
  busy?: boolean;
}) {
  const gold = useThemeColor('--color-gold-light');
  return (
    <BouncyPressable
      onPress={onPress}
      disabled={busy}
      scaleTo={pressScale.subtle}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${message}`}
      accessibilityState={{ busy }}
      className="min-h-16 flex-row items-center gap-3 rounded-input border border-gold-line bg-glass px-3.5 py-2.5">
      <Icon size={22} color={gold} fill={gold} fillOpacity={0.3} strokeWidth={2.2} />
      <View className="flex-1 gap-0.5">
        <AppText variant="title" tone="heading">
          {title}
        </AppText>
        <AppText variant="caption" tone="soft">
          {message}
        </AppText>
      </View>
      {busy ? <ActivityIndicator color={gold} /> : <ChevronRight size={20} color={gold} strokeWidth={2.6} />}
    </BouncyPressable>
  );
}

/** The on-screen code while emails aren't set up, in a dashed box with its badge sitting on the top border. */
function DevCodeBox({ code }: { code: string }) {
  return (
    <View className="mt-2 items-center gap-0.5 rounded-input border border-dashed border-gold-light bg-info-soft px-4 pt-4 pb-3">
      <View className="absolute -top-2.5 rounded-full border border-gold-light bg-night-deep px-2.5">
        <AppText variant="overline" tone="gold">
          Under Development
        </AppText>
      </View>
      <AppText variant="caption" tone="soft" align="center">
        Code is not emailed yet. Your code is:
      </AppText>
      <AppText variant="h1" tone="gold" selectable accessibilityLabel={`Your code is ${code.split('').join(' ')}`} style={{ letterSpacing: 3 }}>
        {code}
      </AppText>
      <AppText variant="micro" tone="muted">
        Valid for {OTP_VALID_MS / 60000} minutes
      </AppText>
    </View>
  );
}

export default function DeleteAccountScreen() {
  const [step, setStep] = useState<Step>('warning');
  /** A code was sent and can be typed in; devCode is the on-screen code while emails aren't set up. */
  const [otp, setOtp] = useState<{ devCode: string | null } | null>(null);
  const [otpBusy, setOtpBusy] = useState<'sending' | 'verifying' | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const summary = useLoadable(fetchAccountSummary);
  const [text, gold] = useThemeColors(['--color-text', '--color-gold-light']);
  const email = getCachedUser()?.email;

  const goTo = (next: Step) => setStep(next);
  const back = () => {
    const index = STEPS.indexOf(step);
    if (index > 0) setStep(STEPS[index - 1]);
  };


  const sendCode = async () => {
    setOtpBusy('sending');
    setOtp(null);
    setOtpInput('');
    setOtpError(null);
    try {
      setOtp(await sendDeletionCode());
    } catch (error) {
      setOtpError(error instanceof Error ? error.message : 'The code could not be sent. Please try again.');
    } finally {
      setOtpBusy(null);
    }
  };
  const startVerify = () => {
    goTo('verify');
    void sendCode();
  };
  const checkCode = async () => {
    setOtpBusy('verifying');
    setOtpError(null);
    try {
      await verifyDeletionCode(otpInput);
      setOtp(null);
      setOtpInput('');
      goTo('confirm');
    } catch (error) {
      // A used-up code is hidden, so the player isn't tempted to type it again.
      if (error instanceof CodeResetError) setOtp(null);
      setOtpError(error instanceof Error ? error.message : 'The code could not be checked. Please try again.');
    } finally {
      setOtpBusy(null);
    }
  };

  const handleLogOut = async () => {
    setLoggingOut(true);
    goOffline();
    await logOut();
    goToLogin();
  };

  const handleDelete = async () => {
    if (confirmText !== CONFIRM_WORD || !understood) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteMyAccount();
      goToLogin();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Your account could not be deleted. Please try again.');
      setDeleting(false);
    }
  };

  const canDelete = confirmText === CONFIRM_WORD && understood && !deleting;

  return (
    <PlayerPage title="Delete Account" logo>
      {step === 'warning' && (
        <StepView
          id="warning"
          art={<TrashArt size={ART_SIZE} />}
          title="This is Permanent"
          message="Deleting your account removes your coins, diamonds, score, wins, friends, match history, achievements and shop items. It cannot be undone, and nothing can be restored.">
          <View className="gap-2.5 pt-3">
            <Button label="I Understand, Continue" size="md" trailingIcon={ArrowRight} onPress={() => goTo('summary')} />
            <Button label="Keep My Account" size="md" variant="outline" onPress={() => router.back()} />
          </View>
          <View className="items-center pt-4">
            <PawnsAndDice width={260} />
          </View>
        </StepView>
      )}

      {step === 'summary' && (
        <StepView id="summary" art={<ChestArt size={ART_SIZE} />} title="You Will Lose All This" message="Everything below is deleted with your account.">
          <LoadGate state={summary}>
            {(data) => (
              <View className="gap-2">
                <View className="flex-row gap-2">
                  <LossTile art="coin" value={data.coins} label="Coins" />
                  <LossTile art="gems" value={data.gems} label="Diamonds" />
                  <LossTile art="score" value={data.score} label="Score" />
                </View>
                <View className="flex-row gap-2">
                  <LossTile icon={Trophy} value={data.wins} label="Total Wins" />
                  <LossTile icon={Users} value={data.friends} label="Friends" />
                  <LossTile icon={Gamepad2} value={data.matches} label="Matches Played" />
                </View>
              </View>
            )}
          </LoadGate>
          <View className="gap-2.5 pt-1">
            <Button label="Continue" size="md" trailingIcon={ArrowRight} onPress={() => goTo('alternatives')} />
            <Button label="Back" size="md" variant="outline" onPress={back} />
          </View>
        </StepView>
      )}

      {step === 'alternatives' && (
        <StepView
          id="alternatives"
          art={<SignpostArt size={ART_SIZE} />}
          title="Before You Go"
          message="You don't have to delete everything. These might help you stay with us.">
          <View className="gap-2">
            <AlternativeRow icon={Bell} title="Adjust Notifications" message="Control how and when we notify you" onPress={() => void Linking.openSettings()} />
            <AlternativeRow
              icon={Settings}
              title="Update Game Settings"
              message="Change game preferences and app behavior"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))}
            />
            <AlternativeRow
              icon={RotateCcw}
              title="Take a Break"
              message="Log out or take a short break and come back anytime"
              busy={loggingOut}
              onPress={() => void handleLogOut()}
            />
          </View>
          <View className="gap-2.5 pt-1">
            <Button label="I Still Want to Delete" size="md" trailingIcon={ArrowRight} onPress={startVerify} />
            <Button label="Back" size="md" variant="outline" onPress={back} />
          </View>
        </StepView>
      )}

      {step === 'verify' && (
        <StepView
          id="verify"
          art={<ShieldKeyArt size={ART_SIZE} />}
          title="Verify It's You"
          message={
            OTP_DELIVERY === 'email'
              ? `We sent a ${OTP_LENGTH}-digit code to ${email ?? 'your email'}. Enter it to prove this is your account.`
              : `Enter the ${OTP_LENGTH}-digit code to prove this is your account.`
          }>
          {otpBusy === 'sending' && <ActivityIndicator color={gold} accessibilityLabel="Sending code" />}
          {otp?.devCode && <DevCodeBox code={otp.devCode} />}
          <TextField
            label="Verification code"
            icon={KeyRound}
            placeholder={`Enter ${OTP_LENGTH}-digit code`}
            value={otpInput}
            onChangeText={(value) => setOtpInput(value.replace(/\D/g, ''))}
            keyboardType="number-pad"
            maxLength={OTP_LENGTH}
            error={otpError ?? undefined}
          />
          <View className="gap-2.5">
            <Button
              label="Verify"
              size="md"
              trailingIcon={ArrowRight}
              loading={otpBusy === 'verifying'}
              disabled={!otp || otpBusy !== null || otpInput.length !== OTP_LENGTH}
              onPress={() => void checkCode()}
            />
            <Button label="Send a New Code" size="md" variant="outline" disabled={otpBusy !== null} onPress={() => void sendCode()} />
            <Button label="Back" size="md" variant="outline" disabled={otpBusy !== null} onPress={back} />
          </View>
        </StepView>
      )}

      {step === 'confirm' && (
        <StepView
          id="confirm"
          art={<TrashArt size={ART_SIZE} />}
          title="Final Confirmation"
          message={`Type ${CONFIRM_WORD} below to delete your account and all its data forever.`}>
          <CheckRow
            label="I understand my account and all its data will be permanently deleted and cannot be restored."
            checked={understood}
            onPress={() => setUnderstood((value) => !value)}
          />
          <TextField
            label={`Type ${CONFIRM_WORD} to confirm`}
            icon={Trash2}
            placeholder={`Type ${CONFIRM_WORD}`}
            value={confirmText}
            onChangeText={setConfirmText}
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!deleting}
          />
          {deleteError && <FormMessage message={deleteError} />}
          <View className="gap-2.5">
            <BouncyPressable
              onPress={() => void handleDelete()}
              disabled={!canDelete}
              scaleTo={pressScale.subtle}
              accessibilityRole="button"
              accessibilityLabel="Delete my account"
              accessibilityState={{ disabled: !canDelete, busy: deleting }}
              className={cn(
                'h-12 flex-row items-center justify-center gap-2 rounded-button border border-burgundy-light bg-burgundy shadow-soft',
                !canDelete && !deleting && 'opacity-50',
              )}>
              {deleting ? <ActivityIndicator color={text} /> : <Trash2 size={19} color={text} strokeWidth={2.4} />}
              <AppText variant="bodyLarge">{deleting ? 'Deleting…' : 'Delete My Account'}</AppText>
            </BouncyPressable>
            <Button label="Cancel" size="md" variant="outline" disabled={deleting} onPress={() => router.back()} />
          </View>
        </StepView>
      )}
    </PlayerPage>
  );
}
