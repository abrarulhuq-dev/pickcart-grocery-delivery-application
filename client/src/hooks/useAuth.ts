



export const useAuth = () => { 


    const login = async (Email: string, Password: string) => {
        // Implement your login logic here
        try {
            if (!Email || !Password) {
                throw new Error('Email and password are required');
            }

            return { status: 'success', message: 'Login successful' };
        } catch (error) {
            console.error('Error logging in:', error);
            return { status: 'error', message: "Error logging in" };
        }
        
    }



    return{
        login,

    }
};
