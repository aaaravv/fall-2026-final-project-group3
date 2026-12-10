import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import './OnboardingFlow.css';
import { getSessionToken, setSessionToken } from '../data/api';
import { createUsernamePool } from '../data/userGenerator';

const runtimeEnv = (globalThis as typeof globalThis & {
    process?: { env?: Record<string, string | undefined> };
}).process?.env ?? {};
const viteEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {};
const GOOGLE_CLIENT_ID = viteEnv.VITE_GOOGLE_CLIENT_ID ?? runtimeEnv.VITE_GOOGLE_CLIENT_ID;
const API_BASE_URL = viteEnv.VITE_API_BASE_URL ?? runtimeEnv.VITE_API_BASE_URL;
const USER_STORAGE_KEY = 'stretchmaster_current_user';

interface GoogleCredentialResponse {
    credential?: string;
}

function saveCurrentUser(userData: { firstName?: string }) {
    try {
        const existingRaw = window.localStorage.getItem(USER_STORAGE_KEY);
        const existing = existingRaw ? JSON.parse(existingRaw) : {};
        const nextUser = {
            ...existing,
            ...(userData.firstName !== undefined ? { firstName: userData.firstName, name: userData.firstName } : {}),
        };
        window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
    } catch {
        // Ignore storage errors
    }
}

declare global {
    interface Window {
        google?: {
            accounts: {
                id: {
                    initialize: (options: {
                        client_id: string;
                        callback: (response: GoogleCredentialResponse) => void;
                    }) => void;
                    renderButton: (
                        parent: HTMLElement,
                        options: {
                            theme: 'outline';
                            size: 'large';
                            text: 'continue_with';
                            shape: 'rectangular';
                            width: number;
                        }
                    ) => void;
                };
            };
        };
    }
}

const OnboardingFlow = () => {
    const navigate = useNavigate();
    // Track which step the user is on
    const [step, setStep] = useState<'checking' | 'signup' | 'profile' | 'complete'>('checking');
    const [isSigningIn, setIsSigningIn] = useState(false);
    const [isSavingProfile, setIsSavingProfile] = useState(false);
    const [authError, setAuthError] = useState('');
    const [profileError, setProfileError] = useState('');
    const googleButtonRef = useRef<HTMLDivElement>(null);
    //
    const [formData, setFormData] = useState({
        firstName: ''
    });
    const [usernamePool, setUsernamePool] = useState<string[]>(createUsernamePool);
    const [usernameIndex, setUsernameIndex] = useState(0);
    const generatedUsername = usernamePool[usernameIndex] || 'StretchMaster';

    const shuffleUsername = () => {
        if (usernameIndex + 1 < usernamePool.length) {
            setUsernameIndex(usernameIndex + 1);
        } else {
            const nextPool = createUsernamePool();
            if (nextPool[0] === generatedUsername && nextPool.length > 1) {
                [nextPool[0], nextPool[1]] = [nextPool[1], nextPool[0]];
            }
            setUsernamePool(nextPool);
            setUsernameIndex(0);
        }
    };

    // Check if the user already has an active session
    useEffect(() => {
        let isCancelled = false;

        async function checkSession() {
            if (!API_BASE_URL) {
                setStep('signup');
                return;
            }

            try {
                const apiBaseUrl = API_BASE_URL.replace(/\/+$/, '');
                const token = getSessionToken();
                const res = await fetch(`${apiBaseUrl}/api/auth/me`, {
                    credentials: 'include',
                    headers: token ? { Authorization: `Bearer ${token}` } : undefined
                });

                if (isCancelled) return;

                if (res.ok) {
                    const data = await res.json();
                    if (data.user) {
                        // User is authenticated; check if they already set up their profile
                        if (data.user.firstName) {
                            navigate('/home', { replace: true });
                            return;
                        }
                        setStep('profile');
                        return;
                    }
                }
            } catch {
                // If backend is not reached or error occurs, fall back to signup
            }

            if (!isCancelled) {
                setStep('signup');
            }
        }

        checkSession();

        return () => {
            isCancelled = true;
        };
    }, [navigate]);

    const handleGoogleCredential = useCallback(async (response: GoogleCredentialResponse) => {
        if (!response.credential) {
            setAuthError('Google did not return a sign-in credential. Please try again.');
            return;
        }

        if (!API_BASE_URL) {
            setAuthError('Sign-in is not configured. Add the backend URL to .env.local and restart the app.');
            return;
        }

        setAuthError('');
        setIsSigningIn(true);

        try {
            const apiBaseUrl = API_BASE_URL.replace(/\/+$/, '');
            const backendResponse = await fetch(`${apiBaseUrl}/api/auth/google`, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ credential: response.credential })
            });

            if (!backendResponse.ok) {
                throw new Error(`Sign-in failed (HTTP ${backendResponse.status}). Please try again.`);
            }

            const result: { sessionToken?: string; user?: { firstName?: string | null } } = await backendResponse.json();
            if (result.sessionToken) {
                setSessionToken(result.sessionToken);
            }
            const googleFirstName = result.user?.firstName;
            if (googleFirstName) {
                setFormData((current) => ({ ...current, firstName: googleFirstName }));
                saveCurrentUser({ firstName: googleFirstName });
            }
            setStep('profile');
        } catch (error) {
            setAuthError(
                error instanceof Error
                    ? error.message
                    : 'Could not complete Google sign-in. Please try again.'
            );
        } finally {
            setIsSigningIn(false);
        }
    }, []);

    useEffect(() => {
        if (step !== 'signup' || !googleButtonRef.current) {
            return;
        }

        if (!GOOGLE_CLIENT_ID) {
            setAuthError('Google sign-in is not configured. Add the client ID to .env.local and restart the app.');
            return;
        }

        let isCancelled = false;
        const buttonContainer = googleButtonRef.current;
        let script = document.querySelector<HTMLScriptElement>('script[data-google-identity-services]');

        const handleScriptLoad = () => {
            if (isCancelled) {
                return;
            }

            if (!window.google) {
                setAuthError('Google sign-in could not be initialized. Please refresh and try again.');
                return;
            }

            window.google.accounts.id.initialize({
                client_id: GOOGLE_CLIENT_ID,
                callback: handleGoogleCredential
            });
            window.google.accounts.id.renderButton(buttonContainer, {
                theme: 'outline',
                size: 'large',
                text: 'continue_with',
                shape: 'rectangular',
                width: 300
            });
        };

        const handleScriptError = () => {
            if (!isCancelled) {
                setAuthError('Google sign-in could not load. Check your connection and try again.');
            }
        };

        if (window.google) {
            handleScriptLoad();
        } else {
            if (!script) {
                script = document.createElement('script');
                script.src = 'https://accounts.google.com/gsi/client';
                script.async = true;
                script.defer = true;
                script.dataset.googleIdentityServices = 'true';
                document.head.appendChild(script);
            }

            script.addEventListener('load', handleScriptLoad);
            script.addEventListener('error', handleScriptError);
        }

        return () => {
            isCancelled = true;
            script?.removeEventListener('load', handleScriptLoad);
            script?.removeEventListener('error', handleScriptError);
        };
    }, [handleGoogleCredential, step]);

    // Handle input changes for the form fields
    const handleInputChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const handleProfileSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!API_BASE_URL) {
            setProfileError('Profile saving is not configured. Add the backend URL to .env.local and restart the app.');
            return;
        }

        setProfileError('');
        setIsSavingProfile(true);
        try {
            const apiBaseUrl = API_BASE_URL.replace(/\/+$/, '');
            const token = getSessionToken();
            const response = await fetch(`${apiBaseUrl}/api/profile`, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {})
                },
                body: JSON.stringify({
                    firstName: generatedUsername
                })
            });

            if (!response.ok) {
                let message = `Could not save your profile (HTTP ${response.status}).`;
                try {
                    const result: { error?: string } = await response.json();
                    if (result.error) {
                        message = result.error;
                    }
                } catch {
                    // Keep the HTTP status message when the server doesn't return JSON.
                }
                throw new Error(message);
            }

            saveCurrentUser({
                firstName: generatedUsername,
            });
            setStep('complete');
        } catch (error) {
            setProfileError(
                error instanceof Error
                    ? error.message
                    : 'Could not save your profile. Please try again.'
            );
        } finally {
            setIsSavingProfile(false);
        }
    };

    // 
    return(
        <div className="onboarding-wrapper">
            <div className="onboarding-card">
                {/* Sign up with OAuth */}
                {step === 'signup' && (
                    <div className="step-container">
                        <h1 className="brand-title">StretchMaster</h1>
                        <p className="brand-subtitle">REACH YOUR TOES DAMN IT</p>

                        <div className="oauth-buttons">
                            <div
                                ref={googleButtonRef}
                                className={`google-button-container${isSigningIn ? ' is-loading' : ''}`}
                                aria-busy={isSigningIn}
                                aria-disabled={isSigningIn}
                            />
                            {isSigningIn && <p className="auth-status" role="status">Signing you in...</p>}
                            {authError && <p className="auth-error" role="alert">{authError}</p>}
                        </div>
                    </div>
                )}

                {/* Profile setup step */}
                {step === 'profile' && (
                    <form onSubmit={handleProfileSubmit} className="step-container">
                        <h2>Tell us about yourself</h2>
                        <p className="step-desc">Let's get your info down queen</p>
                        {/* Username generator */}
                        <div className="input-group">
                            <label>Username</label>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', padding: '10px 12px', borderRadius: '10px', border: '1px solid #d8d2f4', background: '#f7f5ff' }}>
                                <strong style={{ color: '#4338ca' }}>{generatedUsername}</strong>
                                <button
                                    type="button"
                                    onClick={shuffleUsername}
                                    style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #d8d2f4', background: '#eeebff', color: '#4338ca', fontWeight: 600, cursor: 'pointer' }}
                                >
                                    Shuffle
                                </button>
                            </div>
                        </div>

                        {/* Name input field */}
                        <div className="input-group">
                            <label>Name</label>
                            <input 
                                type="text" 
                                name="firstName" 
                                value={formData.firstName} 
                                onChange={handleInputChange} 
                                placeholder="Enter your name" 
                                required 
                            />
                        </div>

                        <button type="submit" className="submit-btn" disabled={isSavingProfile}>
                            {isSavingProfile ? 'Saving...' : 'Save Profile'}
                        </button>
                        {profileError && <p className="auth-error" role="alert">{profileError}</p>}
                    </form>
                )}
                {/* Completion step */}
                {step === 'complete' && (
                    <div className="step-container">
                        <h2>You're all set, {formData.firstName}! 🎉</h2>
                        <p className="brand-subtitle">Your profile has been saved.</p>
                        <button className="submit-btn" onClick={() => navigate('/home')}>
                            Let's Go
                        </button>
                    </div>
                )}
            </div>
        </div>
    )
}

export { OnboardingFlow };