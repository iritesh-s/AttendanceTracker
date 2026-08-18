import {useState} from "react";
import { useGoogleLogin } from "@react-oauth/google";

import {useNavigate} from 'react-router-dom';
import { googleAuth } from "../api/axios";
    
const GoogleLogin = (props) => {
    const responseGoogle = async (authResponse) => {
        try {

            if(authResponse.code){
                const response = await googleAuth(authResponse.code);
                console.log(response.data);
            }
            console.log(authResponse);
        } catch (error) {
            console.log('Error while requesting google code : ',error)
        }
    }
	const googleLogin = useGoogleLogin({
		onSuccess: responseGoogle,
		onError: responseGoogle,
		flow: "auth-code",
	});

	return (
		<div className="App">
			<button onClick={googleLogin}>
				Sign in with Google
			</button>	
		</div>
	);
};

export default GoogleLogin;