<?php

namespace App\Http\Requests\Admin;

use App\Models\Place;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreRestaurantPhotosRequest extends FormRequest
{
    public function authorize(): bool
    {
        $place = $this->route('place');

        return $place instanceof Place
            && ($this->user()?->can('update', $place) ?? false);
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'photos' => [
                'required',
                'array',
                'min:1',
                'max:5',
            ],
            'photos.*' => [
                'required',
                'file',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:5120',
            ],
        ];
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $photos = $this->file('photos');

                if (! is_array($photos) || ! array_is_list($photos)) {
                    $validator->errors()->add(
                        'photos',
                        'Photos must be submitted as an ordered list.'
                    );
                }
            },
        ];
    }
}
