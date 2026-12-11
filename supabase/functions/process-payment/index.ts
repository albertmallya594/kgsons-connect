import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface PaymentRequest {
  subscriptionId: string;
  paymentId: string;
  phoneNumber: string;
  amount: number;
  paymentMethod: string;
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Create Supabase client with service role for admin operations
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );

    // Get user from request
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(token);
    
    if (userError || !user) {
      throw new Error('Unauthorized');
    }

    const { subscriptionId, paymentId, phoneNumber, amount, paymentMethod }: PaymentRequest = await req.json();

    console.log('Processing payment:', { subscriptionId, paymentId, phoneNumber, amount, paymentMethod, userId: user.id });

    // Validate that the subscription and payment belong to the user
    const { data: subscription, error: subError } = await supabaseAdmin
      .from('subscriptions')
      .select('*')
      .eq('id', subscriptionId)
      .eq('user_id', user.id)
      .single();

    if (subError || !subscription) {
      throw new Error('Subscription not found or unauthorized');
    }

    const { data: payment, error: payError } = await supabaseAdmin
      .from('payments')
      .select('*')
      .eq('id', paymentId)
      .eq('user_id', user.id)
      .single();

    if (payError || !payment) {
      throw new Error('Payment not found or unauthorized');
    }

    // TODO: Integrate with actual payment gateway (M-Pesa, Airtel Money, etc.)
    // For now, we simulate the payment processing
    // In production, you would:
    // 1. Call the payment gateway API to initiate payment
    // 2. Store the gateway transaction ID
    // 3. Wait for webhook confirmation before activating subscription
    
    console.log('NOTE: This is a simulated payment. Integrate with real payment gateway for production.');
    
    // Simulate payment gateway response delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Generate mock transaction ID
    const transactionId = `TXN_${Date.now()}_${Math.random().toString(36).substring(7)}`;

    // Use the SECURITY DEFINER function to activate the subscription
    // This bypasses RLS policies safely since it validates the user owns the records
    const { error: activateError } = await supabaseAdmin.rpc('activate_subscription', {
      p_subscription_id: subscriptionId,
      p_payment_id: paymentId
    });

    if (activateError) {
      console.error('Error activating subscription:', activateError);
      throw new Error('Failed to activate subscription');
    }

    // Update the transaction ID
    const { error: txnError } = await supabaseAdmin
      .from('payments')
      .update({ transaction_id: transactionId })
      .eq('id', paymentId);

    if (txnError) {
      console.error('Error updating transaction ID:', txnError);
    }

    console.log('Payment processed successfully:', { subscriptionId, paymentId, transactionId });

    return new Response(
      JSON.stringify({ 
        success: true, 
        transactionId,
        message: 'Payment processed successfully' 
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('Error processing payment:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: errorMessage 
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});
