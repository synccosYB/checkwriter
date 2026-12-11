import { useQuery } from '@tanstack/react-query'
import { authClient } from './validationClient'

function useMaskedMFaMethods() {
	return useQuery({
		queryKey: ['Masked MFa Methos'],
		queryFn: () => authClient.get('/mfa-methods', undefined, { timeout: 15000 }),
		retry: 1,
		refetchOnWindowFocus: false
	})
}

export default useMaskedMFaMethods
