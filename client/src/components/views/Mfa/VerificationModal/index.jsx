/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useRef, useState } from 'react'
import {
	Box,
	Typography,
	Button,
	Radio,
	RadioGroup,
	FormControlLabel,
	Divider,
	CircularProgress,
	Alert
} from '@mui/material'

import { styles } from './styles'
import PhoneInput from 'react-phone-input-2'
import { EmailIcon, GuardIcon, MarkIcon } from '../../../shared/Icons'
import { CustomDialog } from '../../../shared/dialog/CustomDialog'
import useMaskedMFaMethods from '../../../../API/validation/useMaskedMFaMethods'
import useSendValidationCode from '../../../../API/validation/useSendValidationCode'
import OTPInput from 'react-otp-input'
import Timer from '../../../shared/Timer'
import useVerifyVerificationCode from '../../../../API/validation/useVerifyVerificationCode'

const EMPTY_METHODS = []

const getApiErrorMessage = (error, fallback) => {
	const apiError = error?.response?.data?.error
	if (typeof apiError === 'string' && apiError.trim()) return apiError
	if (
		typeof apiError?.developerMessage === 'string' &&
		apiError.developerMessage.trim()
	) {
		return apiError.developerMessage
	}
	if (typeof apiError?.message === 'string' && apiError.message.trim()) {
		return apiError.message
	}
	const message = error?.response?.data?.message
	return typeof message === 'string' && message.trim() ? message : fallback
}

export const VerificationModal = ({ open, onClose }) => {
	const {
		data: mfaData,
		isSuccess,
		isLoading,
		isFetching,
		isError,
		error: mfaError,
		refetch
	} = useMaskedMFaMethods()
	const {
		mutate: sendValidationCode,
		isPending: isSendingOtp,
		error: sendValidationError,
		reset: resetSendValidationError
	} = useSendValidationCode()
	const {
		mutate: verifyOTP,
		isPending: isVerifyingOtp,
		error: verifyError,
		reset: resetVerifyOTPState
	} = useVerifyVerificationCode()
	const [step, setStep] = useState(1)
	const [selectedMethod, setSelectedMethod] = useState({
		id: '',
		methodType: '',
		value: ''
	})
	const [verificationCode, setVerificationCode] = useState('')
	const [deliveryMethod, setDeliveryMethod] = useState('sms')
	const [isAutoSendingCode, setIsAutoSendingCode] = useState(false)
	const [initializationMessage, setInitializationMessage] = useState('')
	const [enableResend, setEnableResend] = useState(false)
	const defaultMethodHandled = useRef(false)

	const emails = Array.isArray(mfaData?.methods?.emails)
		? mfaData.methods.emails
		: EMPTY_METHODS
	const phones = Array.isArray(mfaData?.methods?.phoneNumbers)
		? mfaData.methods.phoneNumbers
		: EMPTY_METHODS
	const apps = Array.isArray(mfaData?.methods?.authenticatorApps)
		? mfaData.methods.authenticatorApps
		: EMPTY_METHODS
	const defaultMethodId = mfaData?.defaultMethodId
		? String(mfaData.defaultMethodId)
		: ''
	const defaultMethod = mfaData?.defaultMethod || ''
	const totalMethods = emails.length + phones.length + apps.length
	const hasMethods = totalMethods > 0

	useEffect(() => {
		if (!isSuccess || defaultMethodHandled.current) return

		defaultMethodHandled.current = true
		const methodsByType = {
			email: emails,
			phoneNumber: phones,
			authenticatorApp: apps
		}
		const defaultEntry = methodsByType[defaultMethod]?.find(
			(item) => String(item?._id || '') === defaultMethodId
		)

		if (!defaultEntry) {
			setInitializationMessage(
				hasMethods
					? 'Your saved default verification method is unavailable. Choose another method to continue.'
					: 'No verification methods are configured for this account. Contact your administrator for help restoring access.'
			)
			return
		}

		const method = {
			id: String(defaultEntry._id),
			methodType: defaultMethod,
			value: defaultEntry.value
		}
		setSelectedMethod(method)
		setDeliveryMethod(defaultEntry.defaultDeliveryMethod || 'sms')
		setInitializationMessage('')
		resetSendValidationError()
		resetVerifyOTPState()

		if (defaultMethod === 'authenticatorApp') {
			setStep(2)
			return
		}

		const payload = {
			methodType: method.methodType,
			methodId: method.id
		}
		if (method.methodType === 'phoneNumber') {
			payload.defaultDeliveryMethod = defaultEntry.defaultDeliveryMethod || 'sms'
		}

		setIsAutoSendingCode(true)
		sendValidationCode(payload, {
			onSuccess: () => {
				setStep(2)
				setEnableResend(false)
				setIsAutoSendingCode(false)
			},
			onError: () => {
				setStep(1)
				setIsAutoSendingCode(false)
			}
		})
	}, [
		isSuccess,
		defaultMethod,
		defaultMethodId,
		emails,
		phones,
		apps,
		hasMethods,
		sendValidationCode,
		resetSendValidationError,
		resetVerifyOTPState
	])

	const handleContinue = () => {
		if (!selectedMethod?.id || !selectedMethod?.methodType) {
			setInitializationMessage('Choose a verification method to continue.')
			return
		}

		setInitializationMessage('')
		resetSendValidationError()
		resetVerifyOTPState()
		setVerificationCode('')

		if (selectedMethod.methodType === 'authenticatorApp') {
			setStep(2)
			return
		}

		const payload = {
			methodType: selectedMethod.methodType,
			methodId: selectedMethod.id
		}
		if (selectedMethod.methodType === 'phoneNumber') {
			payload.defaultDeliveryMethod = deliveryMethod
		}

		sendValidationCode(payload, {
			onSuccess: () => {
				setStep(2)
				setEnableResend(false)
			}
		})
	}

	const handleBack = () => {
		setStep(1)
		setVerificationCode('')
		resetVerifyOTPState()
		resetSendValidationError()
	}

	const handleResendCode = () => {
		if (selectedMethod.methodType === 'authenticatorApp') return

		const payload = {
			methodType: selectedMethod.methodType,
			methodId: selectedMethod.id
		}
		if (selectedMethod.methodType === 'phoneNumber') {
			payload.defaultDeliveryMethod = deliveryMethod
		}

		resetSendValidationError()
		sendValidationCode(payload, {
			onSuccess: () => {
				setEnableResend(false)
				setVerificationCode('')
				resetVerifyOTPState()
			}
		})
	}

	const handleVerifyCode = (e) => {
		if (e) {
			e.preventDefault()
		}
		if (verificationCode.length === 6) {
			resetVerifyOTPState()
			verifyOTP({
				methodType: selectedMethod.methodType,
				otp: verificationCode,
				methodId: selectedMethod.id
			})
		}
	}

	const renderMethodSelection = () => (
		<Box sx={styles.verifyMethodContent}>
			{initializationMessage && (
				<Alert severity={hasMethods ? 'info' : 'warning'} sx={{ mb: 2 }}>
					{initializationMessage}
				</Alert>
			)}
			{sendValidationError && (
				<Alert severity="error" sx={{ mb: 2 }}>
					{getApiErrorMessage(
						sendValidationError,
						'We could not send your verification code. Check your delivery method and try again.'
					)}
				</Alert>
			)}
			<RadioGroup
				value={JSON.stringify(selectedMethod)}
				onChange={(e) => {
					const method = JSON.parse(e.target.value)
					setSelectedMethod(method)
					if (method.defaultDeliveryMethod) {
						setDeliveryMethod(method.defaultDeliveryMethod)
					}
					setInitializationMessage('')
					resetSendValidationError()
				}}
			>
				<Box sx={styles.section}>
					<Typography sx={styles.sectionTitle}>
						Authenticator App Codes
					</Typography>
					<Box sx={styles.appListContainer}>
						{apps?.map((app) => (
							<FormControlLabel
								key={app._id}
								value={JSON.stringify({
									id: app?._id,
									methodType: 'authenticatorApp',
									value: app.value
								})}
								control={<Radio sx={styles.radio} />}
								label={
									<Box sx={styles.appInfo}>
										<GuardIcon />
										<Box sx={styles.appTextContainer}>
											<MarkIcon />
											<Typography sx={styles.appName}>{app.value}</Typography>
										</Box>
									</Box>
								}
							/>
						))}
					</Box>
				</Box>

				<Divider sx={styles.divider} />
				<Box sx={styles.section}>
					<Typography sx={styles.sectionTitle}>Email Verification</Typography>
					<Box sx={styles.emailListContainer}>
						{emails?.map((email) => (
							<FormControlLabel
								key={email._id}
								value={JSON.stringify({
									id: email?._id,
									methodType: 'email',
									value: email?.value
								})}
								control={<Radio sx={styles.radio} />}
								label={
									<Box sx={styles.methodLabel}>
										<EmailIcon />
										<Typography>{email?.value}</Typography>
										{email.default && (
											<Box sx={styles.appTextContainer}>
												<MarkIcon />
												<Typography sx={styles.appName}>Home Email</Typography>
											</Box>
										)}
									</Box>
								}
							/>
						))}
					</Box>
				</Box>

				<Divider sx={styles.divider} />

				<Box sx={styles.section}>
					<Typography sx={styles.sectionTitle}>Phone Verification</Typography>
					<Box sx={styles.phoneListContainer}>
						{phones?.map((phone) => (
							<FormControlLabel
								value={JSON.stringify({
									id: phone?._id,
									methodType: 'phoneNumber',
									value: phone?.value,
									defaultDeliveryMethod: phone?.defaultDeliveryMethod || 'sms'
								})}
								key={phone._id}
								control={<Radio sx={styles.radio} />}
								label={
									<Box sx={styles.phoneInfo}>
										<Box sx={styles.phoneFlag}>
											<PhoneInput
												country={'usa'}
												value={phone.value}
												disabled
												enableSearch={false}
												containerStyle={styles.flagContainer}
												inputStyle={styles.flagInput}
												buttonStyle={styles.flagButton}
												disableDropdown
												placeholder=""
												specialLabel=""
												preferredCountries={['us']}
											/>
										</Box>
										<Typography sx={styles.phoneNumber}>
											{phone.value}
										</Typography>
										{phone.default && (
											<Box sx={styles.appTextContainer}>
												<MarkIcon />
												<Typography sx={styles.appName}>
													Official Number
												</Typography>
											</Box>
										)}
									</Box>
								}
							/>
						))}
					</Box>
				</Box>
			</RadioGroup>
			{selectedMethod.methodType === 'phoneNumber' && (
				<Box sx={styles.section}>
					<Typography sx={styles.sectionTitle}>Delivery Method</Typography>

					<Typography sx={styles.setionDescription}>
						You'll receive a digit code via SMS or voice call. Make sure your
						phone is nearby.
					</Typography>

					<RadioGroup
						value={deliveryMethod}
						onChange={(e) => setDeliveryMethod(e.target.value)}
					>
						<Box sx={styles.deliveryGroup}>
							<FormControlLabel
								value="sms"
								control={<Radio sx={styles.radio} />}
								label="Text Message"
							/>
							<FormControlLabel
								value="call"
								control={<Radio sx={styles.radio} />}
								label="Phone Call"
							/>
						</Box>
					</RadioGroup>
				</Box>
			)}
		</Box>
	)

	const methodTitle = {
		email: 'Email',
		phoneNumber: 'Phone Number',
		authenticatorApp: 'Authenticator App'
	}

	const renderVerification = () => (
		<form onSubmit={handleVerifyCode}>
			<Typography sx={styles.description}>
				Your {methodTitle[selectedMethod?.methodType]} for verification is:
				&nbsp;
				{selectedMethod?.value}. Please check your messages and enter the
				verification code to proceed.
			</Typography>

			<Box sx={styles.verificationSection}>
				<Box sx={styles.codeInputContainer}>
					<OTPInput
						shouldAutoFocus
						value={verificationCode}
						onChange={setVerificationCode}
						numInputs={6}
						sx={styles.codeInput}
						renderInput={(props) => (
							<input
								{...props}
								className=""
								type="number"
								style={{
									marginRight: '8px',
									width: '40px',
									height: '40px',
									borderRadius: '8px',
									border: '1px solid rgba(206, 206, 206, 1)',
									fontSize: '24px',
									fontWeight: '400',
									lineHeight: '1',
									textAlign: 'center'
								}}
							/>
						)}
					/>
				</Box>

				{sendValidationError && (
					<Alert severity="error" sx={{ mb: 2 }}>
						{getApiErrorMessage(
							sendValidationError,
							'We could not resend your verification code. Please try again.'
						)}
					</Alert>
				)}
				<Typography sx={styles.error}>
					{verifyError
						? getApiErrorMessage(
								verifyError,
								'The verification code could not be verified. Please try again.'
							)
						: ''}
				</Typography>

				{selectedMethod.methodType !== 'authenticatorApp' && (
					<Box sx={styles.resendSection}>
						{!enableResend && (
							<Timer onTimerComplete={() => setEnableResend(true)} />
						)}
						<Typography
							disabled={!enableResend || isSendingOtp}
							onClick={enableResend && !isSendingOtp ? handleResendCode : undefined}
							sx={{
								color: enableResend ? 'inherit' : 'rgba(0, 0, 0, 0.6)',
								cursor: enableResend ? 'pointer' : 'not-allowed',
								textDecoration: enableResend ? 'underline' : 'none',
								...styles.resendText
							}}
						>
							Resend Code
						</Typography>
					</Box>
				)}
			</Box>

			<Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2, mt: 3 }}>
				<Button onClick={handleBack} variant="outlined" sx={styles.cancelButton}>
					Change Verification Method
				</Button>
				<Button
					type="submit"
					variant="contained"
					disabled={verificationCode.length < 6 || isVerifyingOtp}
					sx={styles.verifyButton}
					endIcon={isVerifyingOtp && <CircularProgress size={'14px'} />}
				>
					Verify Code
				</Button>
			</Box>
		</form>
	)

	if (isLoading || isFetching || isAutoSendingCode) {
		return (
			<Box
				display="flex"
				flexDirection="column"
				justifyContent="center"
				alignItems="center"
				gap={2}
				minHeight="100vh"
			>
				<CircularProgress size={56} sx={{ color: '#ffffff' }} />
				<Typography sx={{ color: '#ffffff' }}>
					Loading secure verification...
				</Typography>
			</Box>
		)
	}

	if (isError) {
		const missingMfaRecord = mfaError?.response?.status === 404
		return (
			<Box
				display="flex"
				flexDirection="column"
				justifyContent="center"
				alignItems="center"
				minHeight="100vh"
				px={2}
			>
				<Box sx={{ width: '100%', maxWidth: 560 }}>
					<Alert severity={missingMfaRecord ? 'warning' : 'error'}>
						{missingMfaRecord
							? 'No verification methods are configured for this account. Contact your administrator or Synccos support to restore access.'
							: 'We could not load your verification methods. Please try again.'}
					</Alert>
					{!missingMfaRecord && (
						<Button
							variant="contained"
							onClick={() => {
								defaultMethodHandled.current = false
								refetch()
							}}
							sx={{ mt: 2, ...styles.continueButton }}
						>
							Try Again
						</Button>
					)}
				</Box>
			</Box>
		)
	}

	if (isSuccess && !hasMethods) {
		return (
			<Box
				display="flex"
				justifyContent="center"
				alignItems="center"
				minHeight="100vh"
				px={2}
			>
				<Box sx={{ width: '100%', maxWidth: 560 }}>
					<Alert severity="warning">
						No verification methods are configured for this account. Contact
						your administrator or Synccos support to restore access.
					</Alert>
				</Box>
			</Box>
		)
	}

	return (
		<CustomDialog
			open={open}
			onClose={onClose}
			title={
				step === 1 ? 'Select a Verification Method' : 'Verify Your Identity'
			}
			content={step === 1 ? renderMethodSelection() : renderVerification()}
			actions={
				step === 1 ? (
					<>
						<Button onClick={onClose} sx={styles.cancelButton}>
							Cancel
						</Button>
						<Button
							onClick={handleContinue}
							disabled={!selectedMethod?.id || isSendingOtp}
							sx={styles.continueButton}
							endIcon={isSendingOtp && <CircularProgress size="14px" />}
						>
							{sendValidationError ? 'Retry' : 'Continue'}
						</Button>
					</>
				) : null
			}
		/>
	)
}
