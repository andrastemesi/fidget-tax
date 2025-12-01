import React, { forwardRef, useRef, useImperativeHandle, useState, useEffect, useCallback } from 'react';
import { Modal, ModalProps, Platform } from 'react-native';

/**
 * SafeModal - A wrapper around React Native's Modal component that fixes the iOS bug
 * where rapid sequential modal operations leave invisible blocking layers.
 *
 * Issue: When modals are opened and closed in quick succession on iOS, the native
 * modal presentation layer doesn't fully clean up, leaving invisible layers that
 * consume touch events (causing the "first tap ignored, second tap works" pattern).
 *
 * Solution: This wrapper enforces proper modal sequencing by tracking when the
 * native layer has actually shown/dismissed, preventing new modals from showing
 * until previous ones have fully cleaned up.
 *
 * Reference: https://github.com/facebook/react-native/issues/50152
 */
const SafeModal = forwardRef<any, ModalProps>((props, ref) => {
  const { visible, onShow, onDismiss, ...otherProps } = props;

  const modalRef = useRef<any>(null);
  useImperativeHandle(ref, () => ({
    ...(modalRef.current || {}),
  }));

  // Internal visibility state for iOS - controls when the native modal actually shows
  const [innerVisible, setInnerVisible] = useState(visible);

  // Tracks whether the native modal layer is currently shown
  const [alreadyVisible, setAlreadyVisible] = useState(false);

  const handleDismiss = useCallback(() => {
    // Mark native layer as dismissed
    setAlreadyVisible(false);
    if (onDismiss) {
      onDismiss();
    }
  }, [onDismiss]);

  const handleShow = useCallback((e: any) => {
    // Mark native layer as shown
    setAlreadyVisible(true);
    if (onShow) {
      onShow(e);
    }
  }, [onShow]);

  useEffect(() => {
    // Only update innerVisible when safe to do so:
    // - Show: only if no modal is currently visible (alreadyVisible=false)
    // - Hide: only if a modal is currently visible (alreadyVisible=true)
    // This prevents race conditions in the native modal presentation layer
    if (!alreadyVisible && visible) {
      setInnerVisible(true);
    }
    if (alreadyVisible && !visible) {
      setInnerVisible(false);
    }
  }, [alreadyVisible, visible]);

  return (
    <Modal
      ref={modalRef}
      visible={Platform.OS === 'ios' ? innerVisible : visible}
      onShow={handleShow}
      onDismiss={handleDismiss}
      {...otherProps}
    />
  );
});

SafeModal.displayName = 'SafeModal';

export default SafeModal;
